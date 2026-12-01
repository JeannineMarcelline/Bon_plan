import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../../../context/AuthContext';
import { supabase } from '../../../lib/supabase';

const STATUTS = {
  nouvelle: { label: 'En attente de réponse', color: '#F59E0B', bgColor: '#FEF3C7', icon: 'time-outline' },
  repondue: { label: 'Réponse reçue', color: '#3B82F6', bgColor: '#DBEAFE', icon: 'chatbubble-outline' },
  acceptee: { label: 'Acceptée', color: '#10B981', bgColor: '#D1FAE5', icon: 'checkmark-circle-outline' },
  refusee: { label: 'Refusée', color: '#EF4444', bgColor: '#FEE2E2', icon: 'close-circle-outline' },
  annulee: { label: 'Annulée', color: '#6B7280', bgColor: '#F3F4F6', icon: 'ban-outline' },
};

export default function ClientDemandesScreen({ navigation }) {
  const { user } = useAuth();
  const [demandes, setDemandes] = useState([]);
  const [loading, setLoading] = useState(true);

  const charger = async () => {
    if (!user) { setLoading(false); return; }
    try {
      const { data: dems, error } = await supabase
        .from('demandes_service')
        .select('*')
        .eq('id_utilisateur', user.id)
        .order('date_demande', { ascending: false });
      if (error) throw error;

      const idsEnt = [...new Set((dems || []).map((d) => d.id_entreprise))];
      const idsProduits = [...new Set((dems || []).map((d) => d.id_produit).filter(Boolean))];

      let entreprises = {};
      if (idsEnt.length > 0) {
        const { data } = await supabase.from('entreprises').select('id, nom, utilisateur_id').in('id', idsEnt);
        (data || []).forEach((e) => { entreprises[e.id] = e; });
      }
      let produits = {};
      if (idsProduits.length > 0) {
        const { data } = await supabase.from('produits').select('id, nom_produit').in('id', idsProduits);
        (data || []).forEach((p) => { produits[p.id] = p; });
      }

      setDemandes((dems || []).map((d) => ({
        ...d,
        entreprise: entreprises[d.id_entreprise] || null,
        produit: d.id_produit ? produits[d.id_produit] || null : null,
      })));
    } catch (e) {
      console.error('Erreur chargement mes demandes:', e);
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(useCallback(() => { charger(); }, [user?.id]));

  
  const changerStatut = async (demande, nouveauStatut, statutsAutorises, titreNotif, messageNotif) => {
    try {
      const { data, error } = await supabase
        .from('demandes_service')
        .update({ statut: nouveauStatut })
        .eq('id', demande.id)
        .in('statut', statutsAutorises)
        .select();
      if (error) throw error;
      if (!data || data.length === 0) {
        Alert.alert('Déjà modifiée', 'Cette demande a changé entre-temps.');
        await charger();
        return;
      }
      if (demande.entreprise?.utilisateur_id) {
        try {
          await supabase.from('notifications').insert({
            utilisateur_id: demande.entreprise.utilisateur_id,
            titre: titreNotif,
            message: messageNotif,
            lue: false,
          });
        } catch (e) {
          console.error('Erreur notif (non bloquant):', e);
        }
      }
      await charger();
    } catch (e) {
      console.error('Erreur changement statut:', e);
      Alert.alert('Erreur', 'Action impossible pour le moment.');
    }
  };

  const accepter = (d) =>
    changerStatut(d, 'acceptee', ['repondue'], 'Réponse acceptée', `${d.description.slice(0, 60)}`);

  const annuler = (d) =>
    Alert.alert('Annuler cette demande ?', '', [
      { text: 'Non', style: 'cancel' },
      {
        text: 'Annuler la demande',
        style: 'destructive',
        onPress: () =>
          changerStatut(d, 'annulee', ['nouvelle', 'repondue'], 'Demande annulée', `${d.description.slice(0, 60)}`),
      },
    ]);

    const refuser = (d) =>
  Alert.alert('Refuser cette proposition ?', 'Le professionnel sera prévenu.', [
    { text: 'Non', style: 'cancel' },
    {
      text: 'Refuser',
      style: 'destructive',
      onPress: () =>
        changerStatut(d, 'refusee', ['repondue'], 'Proposition refusée', `${d.description.slice(0, 60)}`),
    },
  ]);

  const renderItem = ({ item }) => {
    const s = STATUTS[item.statut] || STATUTS.nouvelle;
    const date = item.date_demande
      ? new Date(item.date_demande).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' })
      : '';

    return (
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={styles.entreprise}>{item.entreprise?.nom || 'Entreprise'}</Text>
          <View style={[styles.badge, { backgroundColor: s.bgColor }]}>
            <Ionicons name={s.icon} size={14} color={s.color} />
            <Text style={[styles.badgeText, { color: s.color }]}>{s.label}</Text>
          </View>
        </View>

        {item.produit && <Text style={styles.produit}>📌 {item.produit.nom_produit}</Text>}
        <Text style={styles.description}>{item.description}</Text>
        <Text style={styles.date}>Envoyée le {date}</Text>

        {item.reponse_pro ? (
          <View style={styles.reponseBox}>
            <Text style={styles.reponseLabel}>Réponse du professionnel</Text>
            <Text style={styles.reponseText}>{item.reponse_pro}</Text>
            {item.prix_propose != null && (
              <Text style={styles.reponsePrix}>{Number(item.prix_propose).toLocaleString('fr-FR')} Ar</Text>
            )}
          </View>
        ) : null}

        {item.statut === 'repondue' && (
          <View style={styles.actions}>
           <TouchableOpacity style={[styles.btn, styles.btnSecondaire]} onPress={() => refuser(item)}>
           <Text style={styles.btnSecondaireText}>Refuser</Text>
              </TouchableOpacity>
            <TouchableOpacity style={[styles.btn, styles.btnPrimaire]} onPress={() => accepter(item)}>
              <Text style={styles.btnPrimaireText}>Accepter</Text>
            </TouchableOpacity>
          </View>
        )}

        {item.statut === 'nouvelle' && (
          <TouchableOpacity style={[styles.btn, styles.btnSecondaire, { marginTop: 4 }]} onPress={() => annuler(item)}>
            <Text style={styles.btnSecondaireText}>Annuler ma demande</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator size="large" color="#2563EB" />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#1A1A2E" />
        </TouchableOpacity>
        <Text style={styles.title}>Mes demandes</Text>
      </View>

      <FlatList
        data={demandes}
        keyExtractor={(item) => String(item.id)}
        renderItem={renderItem}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        onRefresh={charger}
        refreshing={loading}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="document-text-outline" size={56} color="#D1D5DB" />
            <Text style={styles.emptyTitle}>Aucune demande</Text>
            <Text style={styles.emptySub}>Vos demandes de devis ou de visite apparaîtront ici.</Text>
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
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14,
    backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#F3F4F6',
  },
  backButton: { padding: 4 },
  title: { fontSize: 20, fontWeight: 'bold', color: '#111827', marginLeft: 12 },
  list: { padding: 16, paddingBottom: 40 },
  card: {
    backgroundColor: '#fff', borderRadius: 12, padding: 16, marginBottom: 12,
    borderWidth: 1, borderColor: '#E5E7EB',
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, gap: 8 },
  entreprise: { fontSize: 16, fontWeight: '600', color: '#111827', flex: 1 },
  badge: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20, gap: 4 },
  badgeText: { fontSize: 12, fontWeight: '600' },
  produit: { fontSize: 14, fontWeight: '500', color: '#2563EB', marginBottom: 6 },
  description: { fontSize: 14, color: '#374151', marginBottom: 6 },
  date: { fontSize: 12, color: '#9CA3AF', marginBottom: 8 },
  reponseBox: { backgroundColor: '#F0F9FF', borderRadius: 10, padding: 12, marginBottom: 8 },
  reponseLabel: { fontSize: 12, fontWeight: '700', color: '#0369A1', marginBottom: 4 },
  reponseText: { fontSize: 14, color: '#374151' },
  reponsePrix: { fontSize: 16, fontWeight: 'bold', color: '#2563EB', marginTop: 6 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 4 },
  btn: { flex: 1, paddingVertical: 12, borderRadius: 10, alignItems: 'center' },
  btnPrimaire: { backgroundColor: '#2563EB' },
  btnPrimaireText: { color: '#fff', fontWeight: '600', fontSize: 15 },
  btnSecondaire: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#D1D5DB' },
  btnSecondaireText: { color: '#374151', fontWeight: '600', fontSize: 15 },
  empty: { alignItems: 'center', paddingTop: 60 },
  emptyTitle: { fontSize: 18, fontWeight: 'bold', color: '#111827', marginTop: 12 },
  emptySub: { fontSize: 14, color: '#6B7280', marginTop: 6, textAlign: 'center' },
});