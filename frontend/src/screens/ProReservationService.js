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
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';

// ===== AJOUT : apparence de chaque statut =====
const BADGES = {
  en_attente: { label: 'En attente', bg: '#FEF3C7', color: '#B45309' },
  confirmee: { label: 'Confirmé', bg: '#D1FAE5', color: '#10B981' },
  refusee: { label: 'Refusé', bg: '#FEE2E2', color: '#EF4444' },
  annulee: { label: 'Annulé', bg: '#F3F4F6', color: '#6B7280' },
  terminee: { label: 'Terminé', bg: '#DBEAFE', color: '#2563EB' },
};
// ===== FIN AJOUT =====

export default function ProReservationService({ navigation }) {
  const { user } = useAuth();
  const [reservations, setReservations] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadReservations = async () => {
    if (!user) return;
    try {
      // Récupérer l'entreprise du pro
      const { data: ent } = await supabase
        .from('entreprises')
        .select('id')
        .eq('utilisateur_id', user.id)
        .maybeSingle();

      if (!ent) {
        setReservations([]);
        setLoading(false);
        return;
      }

      const { data, error } = await supabase
        .from('reservation_service')
        .select(`
          *,
          utilisateurs (nom, telephone)
        `)
        .eq('id_entreprise', ent.id)
        .order('date_reservation', { ascending: true });

      if (error) throw error;
      setReservations(data || []);
    } catch (error) {
      console.error('Erreur chargement réservations service:', error);
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(useCallback(() => { loadReservations(); }, [user?.id]));

  const changerStatut = async (reservation, nouveauStatut) => {
    try {
      const { error } = await supabase
        .from('reservation_service')
        .update({ statut: nouveauStatut })
        .eq('id_reservation', reservation.id_reservation);

      if (error) throw error;

      // Notifier le client
      await supabase.from('notifications').insert({
        utilisateur_id: reservation.id_utilisateur,
        titre: {
          confirmee: 'Rendez-vous confirmé',
          refusee: 'Rendez-vous refusé',
          annulee: 'Rendez-vous annulé',
          terminee: 'Rendez-vous terminé',
        }[nouveauStatut] || 'Rendez-vous mis à jour',
        message: {
          confirmee: `Votre demande de rendez-vous du ${new Date(reservation.date_reservation).toLocaleDateString('fr-FR')} a été confirmée.`,
          refusee: `Votre demande de rendez-vous du ${new Date(reservation.date_reservation).toLocaleDateString('fr-FR')} a été refusée.`,
          annulee: `Le professionnel a annulé votre rendez-vous du ${new Date(reservation.date_reservation).toLocaleDateString('fr-FR')}.`,
          terminee: `Votre rendez-vous du ${new Date(reservation.date_reservation).toLocaleDateString('fr-FR')} est terminé. Merci !`,
        }[nouveauStatut] || 'Le statut de votre rendez-vous a changé.',
        lue: false,
      });

      await loadReservations();
    } catch (error) {
      if (error?.message?.includes('CONFLIT_CRENEAU')) {
        Alert.alert(
          'Créneau indisponible',
          'Vous avez déjà un rendez-vous confirmé à cette heure (moins d\'une heure d\'écart). Refusez cette demande ou confirmez-en une autre.'
        );
      } else {
        console.error('Erreur changement statut:', error);
        Alert.alert('Erreur', 'Impossible de mettre à jour le statut.');
      }
    }
  };

  // ===== AJOUT : annuler un rendez-vous confirmé (avec confirmation) =====
  const annulerRdv = (reservation) => {
    Alert.alert(
      'Annuler ce rendez-vous ?',
      'Le client sera prévenu par notification.',
      [
        { text: 'Non', style: 'cancel' },
        {
          text: 'Oui, annuler',
          style: 'destructive',
          onPress: () => changerStatut(reservation, 'annulee'),
        },
      ]
    );
  };
  // ===== FIN AJOUT =====

  const renderItem = ({ item }) => {
    const date = new Date(item.date_reservation);
    const estEnAttente = item.statut === 'en_attente';

    return (
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={styles.clientNom}>{item.utilisateurs?.nom || 'Client'}</Text>
          <View style={[styles.badge, { backgroundColor: (BADGES[item.statut] || BADGES.en_attente).bg }]}>
            <Text style={[styles.badgeText, { color: (BADGES[item.statut] || BADGES.en_attente).color }]}>
              {(BADGES[item.statut] || BADGES.en_attente).label}
            </Text>
          </View>
        </View>

        <View style={styles.infoRow}>
          <Ionicons name="calendar-outline" size={16} color="#6B7280" />
          <Text style={styles.infoText}>
            {date.toLocaleDateString('fr-FR', { weekday: 'long', day: '2-digit', month: 'long' })} à {date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
          </Text>
        </View>

        {item.note_client && (
          <View style={styles.infoRow}>
            <Ionicons name="document-text-outline" size={16} color="#6B7280" />
            <Text style={styles.infoText}>{item.note_client}</Text>
          </View>
        )}

        {estEnAttente && (
          <View style={styles.actions}>
            <TouchableOpacity
              style={[styles.btn, styles.btnRefuser]}
              onPress={() => changerStatut(item, 'refusee')}
            >
              <Text style={styles.btnRefuserText}>Refuser</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.btn, styles.btnConfirmer]}
              onPress={() => changerStatut(item, 'confirmee')}
            >
              <Text style={styles.btnConfirmerText}>Confirmer</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* ===== AJOUT : boutons pour un rendez-vous confirmé ===== */}
        {item.statut === 'confirmee' && (
          <View style={styles.actions}>
            <TouchableOpacity
              style={[styles.btn, styles.btnRefuser]}
              onPress={() => annulerRdv(item)}
            >
              <Text style={styles.btnAnnulerText}>Annuler</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.btn, styles.btnConfirmer]}
              onPress={() => changerStatut(item, 'terminee')}
            >
              <Text style={styles.btnConfirmerText}>Terminé</Text>
            </TouchableOpacity>
          </View>
        )}
        {/* ===== FIN AJOUT ===== */}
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
        <Text style={styles.title}>Mes rendez-vous</Text>
      </View>

      <FlatList
        data={reservations}
        keyExtractor={(item) => item.id_reservation}
        renderItem={renderItem}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="calendar-outline" size={56} color="#D1D5DB" />
            <Text style={styles.emptyTitle}>Aucun rendez-vous</Text>
            <Text style={styles.emptySub}>Les demandes de rendez-vous de vos clients apparaîtront ici.</Text>
          </View>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F9FAFB' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', padding: 16, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  backButton: { padding: 4 },
  title: { fontSize: 20, fontWeight: 'bold', color: '#111827', marginLeft: 12 },
  list: { padding: 16, paddingBottom: 40 },
  card: { backgroundColor: '#fff', borderRadius: 12, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: '#E5E7EB' },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  clientNom: { fontSize: 16, fontWeight: '600', color: '#111827' },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  badgeText: { fontSize: 12, fontWeight: '600' },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 },
  infoText: { fontSize: 14, color: '#374151', flex: 1 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 12 },
  btn: { flex: 1, paddingVertical: 10, borderRadius: 8, alignItems: 'center' },
  btnConfirmer: { backgroundColor: '#2563EB' },
  btnConfirmerText: { color: '#fff', fontWeight: '600' },
  btnRefuser: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#D1D5DB' },
  btnRefuserText: { color: '#374151', fontWeight: '600' },
  btnAnnulerText: { color: '#DC2626', fontWeight: '600' },
  empty: { alignItems: 'center', paddingTop: 60 },
  emptyTitle: { fontSize: 18, fontWeight: 'bold', color: '#111827', marginTop: 12 },
  emptySub: { fontSize: 14, color: '#6B7280', marginTop: 6, textAlign: 'center' },
});