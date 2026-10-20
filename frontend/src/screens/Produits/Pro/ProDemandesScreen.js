import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  ScrollView,
  Modal,
  TextInput,
  Alert,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../../../context/AuthContext';
import { supabase } from '../../../lib/supabase';
import { getConfigCategorie } from '../../../Config/categorieConfig';

// Statuts de la table demandes_service
const STATUTS = {
  nouvelle: { label: 'Nouvelle', color: '#F59E0B', bgColor: '#FEF3C7', icon: 'time-outline' },
  repondue: { label: 'Répondue', color: '#3B82F6', bgColor: '#DBEAFE', icon: 'chatbubble-outline' },
  acceptee: { label: 'Acceptée', color: '#10B981', bgColor: '#D1FAE5', icon: 'checkmark-circle-outline' },
  refusee: { label: 'Refusée', color: '#EF4444', bgColor: '#FEE2E2', icon: 'close-circle-outline' },
  annulee: { label: 'Annulée', color: '#6B7280', bgColor: '#F3F4F6', icon: 'ban-outline' },
};
const FILTRES = ['toutes', 'nouvelle', 'repondue', 'acceptee', 'refusee', 'annulee'];

export default function ProDemandesScreen({ navigation }) {
  const { user } = useAuth();
  const [demandes, setDemandes] = useState([]);
  const [categorie, setCategorie] = useState(null);
  const [loading, setLoading] = useState(true);
  const [filtre, setFiltre] = useState('toutes');

  // Fenêtre "Répondre"
  const [cible, setCible] = useState(null);
  const [reponse, setReponse] = useState('');
  const [prix, setPrix] = useState('');
  const [envoi, setEnvoi] = useState(false);

  const mots = getConfigCategorie(categorie).vocabulaire;
  const motPluriel = mots.commandePluriel || 'demandes';

  const charger = async () => {
    if (!user) { setLoading(false); return; }
    try {
      const { data: ent, error: entErr } = await supabase
        .from('entreprises')
        .select('id, categories ( nom )')
        .eq('utilisateur_id', user.id)
        .maybeSingle();
      if (entErr) throw entErr;
      if (!ent) { setDemandes([]); return; }
      setCategorie(ent.categories?.nom || null);

      const { data: dems, error } = await supabase
        .from('demandes_service')
        .select('*')
        .eq('id_entreprise', ent.id)
        .order('date_demande', { ascending: false });
      if (error) throw error;

      // Noms des clients et des produits (2 petites requêtes, sans dépendre des clés étrangères)
      const idsUsers = [...new Set((dems || []).map((d) => d.id_utilisateur))];
      const idsProduits = [...new Set((dems || []).map((d) => d.id_produit).filter(Boolean))];

      let users = {};
      if (idsUsers.length > 0) {
        const { data } = await supabase.from('utilisateurs').select('id, nom, telephone').in('id', idsUsers);
        (data || []).forEach((u) => { users[u.id] = u; });
      }
      let produits = {};
      if (idsProduits.length > 0) {
        const { data } = await supabase.from('produits').select('id, nom_produit').in('id', idsProduits);
        (data || []).forEach((p) => { produits[p.id] = p; });
      }

      setDemandes((dems || []).map((d) => ({
        ...d,
        client: users[d.id_utilisateur] || null,
        produit: d.id_produit ? produits[d.id_produit] || null : null,
      })));
    } catch (e) {
      console.error('Erreur chargement demandes:', e);
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(useCallback(() => { charger(); }, [user?.id]));

  const notifierClient = async (demande, titre, message) => {
    try {
      await supabase.from('notifications').insert({
        utilisateur_id: demande.id_utilisateur,
        titre,
        message,
        lue: false,
      });
    } catch (e) {
      console.error('Erreur notif (non bloquant):', e);
    }
  };

  // Met à jour seulement si la demande est encore "nouvelle" (évite d'écraser une annulation du client)
  const mettreAJour = async (demande, champs) => {
    const { data, error } = await supabase
      .from('demandes_service')
      .update({
        ...champs,
        traite_par: user.id,
        date_traitement: new Date().toISOString(),
      })
      .eq('id', demande.id)
      .eq('statut', 'nouvelle')
      .select();
    if (error) throw error;
    if (!data || data.length === 0) {
      Alert.alert('Déjà modifiée', 'Cette demande a changé entre-temps. La liste va se rafraîchir.');
      await charger();
      return false;
    }
    return true;
  };

  const ouvrirReponse = (demande) => {
    setCible(demande);
    setReponse('');
    setPrix('');
  };

  const envoyerReponse = async () => {
    if (!reponse.trim()) {
      Alert.alert('Erreur', 'Écrivez une réponse au client.');
      return;
    }
    setEnvoi(true);
    try {
      const ok = await mettreAJour(cible, {
        statut: 'repondue',
        reponse_pro: reponse.trim(),
        prix_propose: prix ? parseFloat(prix) : null,
      });
      if (ok) {
        await notifierClient(cible, 'Réponse à votre demande', reponse.trim().slice(0, 80));
        setCible(null);
        await charger();
      }
    } catch (e) {
      console.error('Erreur réponse:', e);
      Alert.alert('Erreur', "Impossible d'envoyer la réponse.");
    } finally {
      setEnvoi(false);
    }
  };

  const refuser = (demande) => {
    Alert.alert('Refuser cette demande ?', 'Le client sera prévenu.', [
      { text: 'Non', style: 'cancel' },
      {
        text: 'Refuser',
        style: 'destructive',
        onPress: async () => {
          try {
            const ok = await mettreAJour(demande, { statut: 'refusee' });
            if (ok) {
              await notifierClient(demande, 'Demande refusée', 'Le professionnel ne peut pas donner suite à votre demande.');
              await charger();
            }
          } catch (e) {
            console.error('Erreur refus:', e);
            Alert.alert('Erreur', 'Impossible de refuser la demande.');
          }
        },
      },
    ]);
  };

  const renderStatut = (statut) => {
    const s = STATUTS[statut] || STATUTS.nouvelle;
    return (
      <View style={[styles.badge, { backgroundColor: s.bgColor }]}>
        <Ionicons name={s.icon} size={14} color={s.color} />
        <Text style={[styles.badgeText, { color: s.color }]}>{s.label}</Text>
      </View>
    );
  };

  const renderItem = ({ item }) => {
    const date = item.date_demande
      ? new Date(item.date_demande).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' })
      : '';
    const dateSouhaitee = item.date_souhaitee
      ? new Date(item.date_souhaitee).toLocaleDateString('fr-FR')
      : null;
    const tel = item.telephone_contact || item.client?.telephone;

    return (
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={styles.client}>{item.client?.nom || 'Client'}</Text>
          {renderStatut(item.statut)}
        </View>

        {item.produit && (
          <Text style={styles.produit}>📌 {item.produit.nom_produit}</Text>
        )}
        <Text style={styles.description}>{item.description}</Text>

        <View style={styles.infos}>
          {item.budget_max != null && (
            <Text style={styles.info}>Budget max : {Number(item.budget_max).toLocaleString('fr-FR')} Ar</Text>
          )}
          {dateSouhaitee && <Text style={styles.info}>Date souhaitée : {dateSouhaitee}</Text>}
          <Text style={styles.infoDate}>Reçue le {date}</Text>
        </View>

        {tel ? (
          <TouchableOpacity style={styles.telBtn} onPress={() => Linking.openURL(`tel:${tel}`)}>
            <Ionicons name="call-outline" size={16} color="#2563EB" />
            <Text style={styles.telText}>{tel}</Text>
          </TouchableOpacity>
        ) : null}

        {item.reponse_pro ? (
          <View style={styles.reponseBox}>
            <Text style={styles.reponseLabel}>Votre réponse</Text>
            <Text style={styles.reponseText}>{item.reponse_pro}</Text>
            {item.prix_propose != null && (
              <Text style={styles.reponsePrix}>{Number(item.prix_propose).toLocaleString('fr-FR')} Ar</Text>
            )}
          </View>
        ) : null}

        {item.statut === 'nouvelle' && (
          <View style={styles.actions}>
            <TouchableOpacity style={[styles.btn, styles.btnRefuser]} onPress={() => refuser(item)}>
              <Text style={styles.btnRefuserText}>Refuser</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.btn, styles.btnRepondre]} onPress={() => ouvrirReponse(item)}>
              <Text style={styles.btnRepondreText}>Répondre</Text>
            </TouchableOpacity>
          </View>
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

  const liste = filtre === 'toutes' ? demandes : demandes.filter((d) => d.statut === filtre);

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#1A1A2E" />
        </TouchableOpacity>
        <Text style={styles.title}>
          {motPluriel.charAt(0).toUpperCase() + motPluriel.slice(1)} reçues
        </Text>
      </View>

      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filtres}>
          {FILTRES.map((f) => {
            const actif = filtre === f;
            const nb = f === 'toutes' ? demandes.length : demandes.filter((d) => d.statut === f).length;
            return (
              <TouchableOpacity
                key={f}
                style={[styles.filtre, actif && styles.filtreActif]}
                onPress={() => setFiltre(f)}
              >
                <Text style={[styles.filtreText, actif && styles.filtreTextActif]}>
                  {f === 'toutes' ? 'Toutes' : STATUTS[f].label} ({nb})
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <FlatList
        data={liste}
        keyExtractor={(item) => String(item.id)}
        renderItem={renderItem}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        onRefresh={charger}
        refreshing={loading}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="mail-open-outline" size={56} color="#D1D5DB" />
            <Text style={styles.emptyTitle}>Aucune demande</Text>
            <Text style={styles.emptySub}>Les demandes de vos clients apparaîtront ici.</Text>
          </View>
        }
      />

      {/* Fenêtre "Répondre" */}
      <Modal visible={!!cible} transparent animationType="slide" onRequestClose={() => setCible(null)}>
        <View style={styles.overlay}>
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>Répondre au client</Text>

            <Text style={styles.label}>Votre réponse *</Text>
            <TextInput
              style={[styles.input, { minHeight: 90, textAlignVertical: 'top' }]}
              placeholder="Ex: Disponible ce samedi, je vous appelle..."
              multiline
              maxLength={500}
              value={reponse}
              onChangeText={setReponse}
            />

            <Text style={styles.label}>Prix proposé (Ar) - facultatif</Text>
            <TextInput
              style={styles.input}
              placeholder="Ex: 150000"
              keyboardType="numeric"
              value={prix}
              onChangeText={setPrix}
            />

            <View style={styles.actions}>
              <TouchableOpacity style={[styles.btn, styles.btnRefuser]} onPress={() => setCible(null)}>
                <Text style={styles.btnRefuserText}>Annuler</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.btn, styles.btnRepondre, envoi && { opacity: 0.6 }]}
                onPress={envoyerReponse}
                disabled={envoi}
              >
                <Text style={styles.btnRepondreText}>{envoi ? 'Envoi...' : 'Envoyer'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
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
  filtres: { paddingHorizontal: 16, paddingVertical: 12, gap: 8 },
  filtre: {
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: '#fff',
    borderWidth: 1, borderColor: '#E5E7EB',
  },
  filtreActif: { backgroundColor: '#2563EB', borderColor: '#2563EB' },
  filtreText: { fontSize: 13, color: '#374151', fontWeight: '500' },
  filtreTextActif: { color: '#fff' },
  list: { padding: 16, paddingBottom: 40 },
  card: {
    backgroundColor: '#fff', borderRadius: 12, padding: 16, marginBottom: 12,
    borderWidth: 1, borderColor: '#E5E7EB',
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  client: { fontSize: 16, fontWeight: '600', color: '#111827', flex: 1 },
  badge: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20, gap: 4 },
  badgeText: { fontSize: 12, fontWeight: '600' },
  produit: { fontSize: 14, fontWeight: '500', color: '#2563EB', marginBottom: 6 },
  description: { fontSize: 14, color: '#374151', marginBottom: 8 },
  infos: { gap: 2, marginBottom: 8 },
  info: { fontSize: 13, color: '#6B7280' },
  infoDate: { fontSize: 12, color: '#9CA3AF' },
  telBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 },
  telText: { fontSize: 14, color: '#2563EB', fontWeight: '500' },
  reponseBox: { backgroundColor: '#F0F9FF', borderRadius: 10, padding: 12, marginBottom: 8 },
  reponseLabel: { fontSize: 12, fontWeight: '700', color: '#0369A1', marginBottom: 4 },
  reponseText: { fontSize: 14, color: '#374151' },
  reponsePrix: { fontSize: 15, fontWeight: 'bold', color: '#2563EB', marginTop: 6 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 4 },
  btn: { flex: 1, paddingVertical: 12, borderRadius: 10, alignItems: 'center' },
  btnRepondre: { backgroundColor: '#2563EB' },
  btnRepondreText: { color: '#fff', fontWeight: '600', fontSize: 15 },
  btnRefuser: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#D1D5DB' },
  btnRefuserText: { color: '#374151', fontWeight: '600', fontSize: 15 },
  empty: { alignItems: 'center', paddingTop: 60 },
  emptyTitle: { fontSize: 18, fontWeight: 'bold', color: '#111827', marginTop: 12 },
  emptySub: { fontSize: 14, color: '#6B7280', marginTop: 6, textAlign: 'center' },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, paddingBottom: 32 },
  sheetTitle: { fontSize: 18, fontWeight: 'bold', color: '#111827', marginBottom: 12 },
  label: { fontSize: 14, fontWeight: '500', color: '#374151', marginBottom: 6, marginTop: 8 },
  input: {
    backgroundColor: '#fff', borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 12,
    paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, color: '#111827',
  },
});