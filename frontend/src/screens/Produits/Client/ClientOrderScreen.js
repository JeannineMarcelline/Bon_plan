import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../../../context/AuthContext';
import { supabase } from '../../../lib/supabase';
import { getConfigCategorie } from '../../../Config/categorieConfig';

export default function ClientOrderScreen({ navigation }) {
  const { user } = useAuth();
  const [commandes, setCommandes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filtre, setFiltre] = useState('toutes');

  const loadCommande = async () => {
    if (!user) {
      setLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase
        .from('commande')
        .select(`
          *,
          entreprises ( nom, logo, categories ( nom ) ),
          ligne_commande (
            quantite,
            prix_unitaire,
            total_ligne,
            produits ( nom_produit, photos_produit )
          )
        `)
        .eq('id_client', user.id)
        .is('date_debut', null)   
        .order('date_commande', { ascending: false });

      if (error) throw error;

      setCommandes(data || []);
    } catch (error) {
      console.error('Erreur de chargement de commande', error);
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadCommande();
    }, [user?.id])
  );


  const STATUTS = {
    en_attente: {
      label: 'En attente',
      color: '#F59E0B',
      bgColor: '#FEF3C7',
      icon: 'time-outline',
    },
    confirmée: {
      label: 'Confirmée',
      color: '#3B82F6',
      bgColor: '#DBEAFE',
      icon: 'checkmark-circle-outline',
    },
    annulée: {
      label: 'Annulée',
      color: '#EF4444',
      bgColor: '#FEE2E2',
      icon: 'close-circle-outline',
    },
  };

  
  const FILTRES = [
    { key: 'toutes', label: 'Toutes' },
    { key: 'en_attente', label: 'En attente' },
    { key: 'confirmée', label: 'À payer' },
    { key: 'payée', label: 'Payées' },
    { key: 'annulée', label: 'Annulées' },
  ];

  const commandesFiltrees = commandes.filter((c) => {
    if (filtre === 'toutes') return true;
    if (filtre === 'payée') return !!c.paye;
    if (filtre === 'confirmée') return c.statut === 'confirmée' && !c.paye;
    return c.statut === filtre;
  });
  

  const renderStatut = (statut) => {
    const config = STATUTS[statut] || STATUTS.en_attente;
    return (
      <View style={[styles.statutBadge, { backgroundColor: config.bgColor }]}>
        <Ionicons name={config.icon} size={14} color={config.color} />
        <Text style={[styles.statutText, { color: config.color }]}>
          {config.label}
        </Text>
      </View>
    );
  };

  
  const renderItem = ({ item }) => {
    const totalItems =
      item.ligne_commande?.reduce((sum, ligne) => sum + ligne.quantite, 0) || 0;

    const date = new Date(item.date_commande);
    const dateFormatee = date.toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });

    const nomCategorie = item.entreprises?.categories?.nom || null;
    const config = getConfigCategorie(nomCategorie);
    const mots = config.vocabulaire;

    
    const articleLabel = mots.article || 'article';
    const articlePlurielLabel = mots.articlePluriel || 'articles';

    return (
      <TouchableOpacity
        style={styles.card}
        onPress={() =>
          navigation.navigate('ClientOrderDetail', {
            commandeId: item.id_commande,
          })
        }
        activeOpacity={0.7}
      >
        <View style={styles.cardHeader}>
          <Text style={styles.reference}>#{item.reference}</Text>
          {renderStatut(item.statut)}
        </View>

        <View style={styles.cardBody}>
          <Text style={styles.entrepriseName}>
            {item.entreprises?.nom || 'Entreprise inconnue'}
          </Text>
          <View style={styles.cardDetails}>
            <Text style={styles.totalItems}>
              {totalItems}{' '}
              {totalItems > 1 ? articlePlurielLabel : articleLabel}
            </Text>
            <Text style={styles.totalPrice}>
              {item.prix_total?.toLocaleString('fr-FR') || 0} Ar
            </Text>
          </View>
        </View>

        <View style={styles.cardFooter}>
          <Text style={styles.date}>{dateFormatee}</Text>
          <Ionicons name="chevron-forward" size={20} color="#9CA3AF" />
        </View>
          
       
        {item.statut === 'annulée' && !!item.raison_annulation && (
          <View style={styles.raisonBox}>
            <Ionicons name="information-circle-outline" size={16} color="#B91C1C" />
            <Text style={styles.raisonText}>{item.raison_annulation}</Text>
          </View>
        )}
      

        {item.paye ? (
          <View style={{ 
            flexDirection: 'row', 
            alignItems: 'center', 
            gap: 6, 
            marginTop: 10,
            backgroundColor: '#D1FAE5',
            paddingVertical: 8,
            paddingHorizontal: 12,
            borderRadius: 8,
            alignSelf: 'flex-start'
          }}>
            <Ionicons name="checkmark-circle" size={18} color="#10B981" />
            <Text style={{ color: '#10B981', fontWeight: 'bold', fontSize: 14 }}>
              Commande payée
            </Text>
          </View>
        ) : item.statut === 'confirmée' ? (
          <>
            
            {item.date_limite_paiement && (
              <View style={styles.limiteBox}>
                <Ionicons name="time-outline" size={16} color="#B45309" />
                <Text style={styles.limiteText}>
                  À payer avant le{' '}
                  {new Date(item.date_limite_paiement).toLocaleDateString('fr-FR')} à{' '}
                  {new Date(item.date_limite_paiement).toLocaleTimeString('fr-FR', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </Text>
              </View>
            )}
     
            <TouchableOpacity
              style={styles.payerButton}
              onPress={() =>
                navigation.navigate('Payment', {
                  commande: item,
                  type: 'commande',
                })
              }
            >
              <Ionicons name="card-outline" size={16} color="#fff" />
              <Text style={styles.payerButtonText}>Payer maintenant</Text>
            </TouchableOpacity>
          </>
        ) : null}
      </TouchableOpacity>
    );
  };

  
  if (loading) {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator size="large" color="#2563EB" />
      </SafeAreaView>
    );
  }

  if (commandes.length === 0) {
    return (
      <SafeAreaView style={styles.emptyContainer}>
        <Ionicons name="receipt-outline" size={60} color="#D1D5DB" />
        <Text style={styles.emptyTitle}>Aucune commande</Text>
        <Text style={styles.emptySub}>
          Vous n'avez pas encore passé de commande.
        </Text>
        <TouchableOpacity
          style={styles.browseButton}
          onPress={() => navigation.navigate('Accueil')}
        >
          <Text style={styles.browseButtonText}>Parcourir les produits</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backButton}
        >
          <Ionicons name="arrow-back" size={24} color="#1A1A2E" />
        </TouchableOpacity>
        <Text style={styles.title}>📦 Mes commandes</Text>
      </View>

     
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.filtresScroll}
        contentContainerStyle={styles.filtresContent}
      >
        {FILTRES.map((f) => {
          const actif = filtre === f.key;
          return (
            <TouchableOpacity
              key={f.key}
              style={[styles.chip, actif && styles.chipActive]}
              onPress={() => setFiltre(f.key)}
              activeOpacity={0.8}
            >
              <Text style={[styles.chipText, actif && styles.chipTextActive]}>
                {f.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>


      <FlatList
        data={commandesFiltrees}
        keyExtractor={(item) =>
          item.id_commande?.toString() || Math.random().toString()
        }
        renderItem={renderItem}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        onRefresh={loadCommande}
        refreshing={loading}
        ListEmptyComponent={
          <View style={{ alignItems: 'center', paddingTop: 40 }}>
            <Text style={{ color: '#6B7280', fontSize: 14 }}>
              Aucune commande dans cette catégorie.
            </Text>
          </View>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F9FAFB' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  backButton: { padding: 4 },
  title: { fontSize: 20, fontWeight: 'bold', color: '#111827', marginLeft: 12 },
  list: { padding: 16, paddingBottom: 40 },

  card: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  reference: { fontSize: 14, fontWeight: '600', color: '#111827' },

  statutBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
    gap: 4,
  },
  statutText: { fontSize: 12, fontWeight: '600' },

  cardBody: { marginBottom: 8 },
  entrepriseName: { fontSize: 15, fontWeight: '500', color: '#374151' },
  cardDetails: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  totalItems: { fontSize: 13, color: '#6B7280' },
  totalPrice: { fontSize: 17, fontWeight: 'bold', color: '#2563EB' },

  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  date: { fontSize: 12, color: '#9CA3AF' },

  // ===== AJOUT : styles du bouton Payer (ils manquaient) =====
  filtresScroll: { flexGrow: 0, flexShrink: 0, backgroundColor: '#fff' },
  filtresContent: { paddingHorizontal: 16, paddingVertical: 10, gap: 8, alignItems: 'center' },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: '#F3F4F6',
  },
  chipActive: { backgroundColor: '#2563EB' },
  chipText: { fontSize: 13, fontWeight: '600', color: '#4B5563' },
  chipTextActive: { color: '#fff' },
  raisonBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
    backgroundColor: '#FEE2E2',
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  raisonText: { flex: 1, fontSize: 13, color: '#B91C1C', fontWeight: '500' },
  limiteBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
    backgroundColor: '#FEF3C7',
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  limiteText: { flex: 1, fontSize: 13, fontWeight: '600', color: '#B45309' },
  payerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#2563EB',
    borderRadius: 10,
    paddingVertical: 12,
    marginTop: 12,
  },
  payerButtonText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 14,
  },


  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#111827',
    marginTop: 16,
  },
  emptySub: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
    marginTop: 8,
  },
  browseButton: {
    backgroundColor: '#2563EB',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 10,
    marginTop: 20,
  },
  browseButtonText: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
});