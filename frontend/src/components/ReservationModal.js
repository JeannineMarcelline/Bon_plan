import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Modal,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';

export default function ReservationModal({ visible, onClose, entreprise }) {
  const { user } = useAuth();
  const [date, setDate] = useState(null);
  const [heure, setHeure] = useState(null);
  const [note, setNote] = useState('');
  const [showDate, setShowDate] = useState(false);
  const [showTime, setShowTime] = useState(false);
  const [loading, setLoading] = useState(false);

  const envoyer = async () => {
    if (!user) {
      Alert.alert('Connexion requise', 'Connectez-vous pour réserver.');
      return;
    }
    if (!date || !heure) {
      Alert.alert('Erreur', 'Veuillez choisir une date et une heure.');
      return;
    }

    const dateComplete = new Date(date);
    dateComplete.setHours(heure.getHours(), heure.getMinutes(), 0, 0);

    if (dateComplete < new Date()) {
      Alert.alert('Date invalide', 'La date ne peut pas être dans le passé.');
      return;
    }

    setLoading(true);
    try {
      // ===== AJOUT : vérifier que le créneau n'est pas déjà pris =====
      const { data: libre, error: dispoError } = await supabase.rpc('creneau_disponible', {
        p_entreprise: entreprise.id,
        p_date: dateComplete.toISOString(),
      });
      if (dispoError) throw dispoError;

      if (libre === false) {
        Alert.alert(
          'Créneau indisponible',
          'Ce créneau est déjà pris. Veuillez choisir une autre heure.'
        );
        return;
      }
      // ===== FIN AJOUT =====

      const { error } = await supabase.from('reservation_service').insert({
        id_utilisateur: user.id,
        id_entreprise: entreprise.id,
        date_reservation: dateComplete.toISOString(),
        note_client: note.trim() || null,
        statut: 'en_attente',
      });

      if (error) throw error;

      // Notifier le pro
      try {
        const { data: entData } = await supabase
          .from('entreprises')
          .select('utilisateur_id')
          .eq('id', entreprise.id)
          .maybeSingle();

        if (entData?.utilisateur_id) {
          await supabase.from('notifications').insert({
            utilisateur_id: entData.utilisateur_id,
            titre: 'Nouvelle demande de rendez-vous',
            message: `${user.nom || 'Un client'} souhaite un rendez-vous le ${dateComplete.toLocaleDateString('fr-FR')} à ${dateComplete.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}.`,
            lue: false,
          });
        }
      } catch (e) {
        console.error('Erreur notif:', e);
      }

      Alert.alert('Demande envoyée', 'Le professionnel vous confirmera le rendez-vous.');
      onClose(); 
      setDate(null);
      setHeure(null);
      setNote('');
    } catch (error) {
      console.error('Erreur réservation service:', error);
      Alert.alert('Erreur', "Impossible d'envoyer la demande.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <View style={styles.modalSheet}>
          <View style={styles.modalSheetHeader}>
            <Text style={styles.modalSheetTitle}>Prendre rendez-vous</Text>
            <TouchableOpacity style={styles.modalSheetClose} onPress={onClose}>
              <Ionicons name="close" size={18} color="#6B7280" />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false}>
            <Text style={styles.label}>Date du rendez-vous *</Text>
            <TouchableOpacity style={styles.fieldBox} onPress={() => setShowDate(true)}>
              <Ionicons name="calendar-outline" size={16} color="#6B7280" />
              <Text style={[styles.fieldText, date && styles.fieldTextFilled]}>
                {date ? date.toLocaleDateString('fr-FR') : 'Choisir une date'}
              </Text>
            </TouchableOpacity>
            {showDate && (
              <DateTimePicker
                value={date || new Date()}
                mode="date"
                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                minimumDate={new Date()}
                onChange={(event, selectedDate) => {
                  if (Platform.OS === 'android') setShowDate(false);
                  if (event.type === 'dismissed') return;
                  if (selectedDate) setDate(selectedDate);
                }}
              />
            )}

            <Text style={styles.label}>Heure du rendez-vous *</Text>
            <TouchableOpacity style={styles.fieldBox} onPress={() => setShowTime(true)}>
              <Ionicons name="time-outline" size={16} color="#6B7280" />
              <Text style={[styles.fieldText, heure && styles.fieldTextFilled]}>
                {heure ? heure.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : 'Choisir une heure'}
              </Text>
            </TouchableOpacity>
            {showTime && (
              <DateTimePicker
                value={heure || new Date()}
                mode="time"
                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                is24Hour={true}
                onChange={(event, selectedTime) => {
                  if (Platform.OS === 'android') setShowTime(false);
                  if (event.type === 'dismissed') return;
                  if (selectedTime) setHeure(selectedTime);
                }}
              />
            )}

            <Text style={styles.label}>Note (facultatif)</Text>
            <TextInput
              style={styles.input}
              placeholder="Précisez votre besoin..."
              placeholderTextColor="#9CA3AF"
              multiline
              value={note}
              onChangeText={setNote}
              maxLength={200}
            />

            
            <View style={styles.infoBox}>
              <Ionicons name="cash-outline" size={18} color="#1D4ED8" />
              <Text style={styles.infoBoxText}>
                Le paiement se fait sur place
              </Text>
            </View>
          

            <TouchableOpacity
              style={[styles.btnSearch, loading && { opacity: 0.6 }]}
              onPress={envoyer}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <>
                  <Ionicons name="send" size={18} color="#fff" />
                  <Text style={styles.btnSearchText}>Envoyer la demande</Text>
                </>
              )}
            </TouchableOpacity>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: '85%',
  },
  modalSheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalSheetTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#111827',
  },
  modalSheetClose: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6B7280',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 6,
    marginTop: 14,
  },
  fieldBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 14,
  },
  fieldText: {
    flex: 1,
    fontSize: 14,
    color: '#9CA3AF',
  },
  fieldTextFilled: {
    color: '#111827',
    fontWeight: '500',
  },
  input: {
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    color: '#111827',
    minHeight: 80,
    textAlignVertical: 'top',
  },
  infoBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: 10,
    padding: 12,
    marginTop: 16,
  },
  infoBoxText: {
    flex: 1,
    fontSize: 13,
    color: '#1E3A8A',
    lineHeight: 18,
  },
  btnSearch: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#2563EB',
    borderRadius: 12,
    paddingVertical: 15,
    marginTop: 24,
  },
  btnSearchText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '700',
  },
});