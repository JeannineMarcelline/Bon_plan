import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../context/AuthContext';
import { supabase } from '../../lib/supabase';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system/legacy';
import { decode } from 'base64-arraybuffer';
import { getConfigCategorie } from '../../Config/categorieConfig';
import DateTimePicker from '@react-native-community/datetimepicker';

const Max_photo = 5;

export default function AddProduit ({navigation, route}) {

const {user} = useAuth();
const produitId = route.params?.produitId || null;
const estModification = produitId !== null;

const [nom_produit, setNom_produit] = useState('');
const [prix_produit, setPrix_produit] = useState('');
const [description_pro, setDescription_pro] = useState('');
const [stock, setStock] = useState('')
const [photos_produit, setPhotos_produit] = useState([]);
const [upLoading, setUpLoading] = useState(false);
const [chargementInitial, setChargementInitial] = useState(true);

const [mots, setMots] = useState(getConfigCategorie(null).vocabulaire);
const [configCat, setConfigCat] = useState(getConfigCategorie(null)); 
const [nomCategorie, setNomCategorie] = useState(null);

const afficherStock = configCat.afficherStock !== false;
const afficherPromotion = configCat.afficherPromotion !== false;

const estImmobilier = nomCategorie === 'Immobilier';
const [typeBien, setTypeBien] = useState('vente'); // 'vente' ou 'location'
const [surface, setSurface] = useState('');
const [quartier, setQuartier] = useState('')

const [entrepriseId, setEntrepriseId] = useState(null);
const [enPromo, setEnPromo] = useState(false);
const [prixPromo, setPrixPromo] = useState('');
const [dateDebutPromo, setDateDebutPromo] = useState(null);
const [dateFinPromo, setDateFinPromo] = useState(null);
const [showPickerDebut, setShowPickerDebut] = useState(false);
const [showPickerFin, setShowPickerFin] = useState(false);
const [heureDebutPromo, setHeureDebutPromo] = useState(null);
const [heureFinPromo, setHeureFinPromo] = useState(null);
const [showTimePickerDebut, setShowTimePickerDebut] = useState(false);
const [showTimePickerFin, setShowTimePickerFin] = useState(false);


useEffect(() => {
  initialiser();
}, []);

const initialiser = async () => {
  try {
    
    const { data: entreprise, error: entrepriseError } = await supabase
      .from('entreprises')
      .select('id, categories ( nom )')
      .eq('utilisateur_id', user.id)
      .maybeSingle();

    if (entrepriseError) throw entrepriseError;

    if (entreprise) {
      setEntrepriseId(entreprise.id);
      const config = getConfigCategorie(entreprise.categories?.nom || null);
      setMots(config.vocabulaire);
      setConfigCat(config);
      setNomCategorie(entreprise.categories?.nom || null);
    }

    if (estModification) {
      await chargerProduitExistant();
    }
  } catch (error) {
    console.error('Erreur initialisation:', error);
  } finally {
    setChargementInitial(false);
  }
};

const chargerProduitExistant = async () => {
  try {
    const { data, error } = await supabase
      .from('produits')
      .select('*')
      .eq('id', produitId)
      .maybeSingle();

    if (error) throw error;

    if (data) {
      setNom_produit(data.nom_produit || '');
      setPrix_produit(data.prix_produit?.toString() || '');
      setDescription_pro(data.description_pro || '');
      setStock(data.stock?.toString() || '');
      setPhotos_produit(data.photos_produit || []);

    if (data.details) {
        if (data.details.typeBien) setTypeBien(data.details.typeBien);
        if (data.details.surface != null) setSurface(data.details.surface.toString());
        if (data.details.quartier) setQuartier(data.details.quartier);
      }  

 if(data.prix_promo != null) {
    setEnPromo(true);
    setPrixPromo(data.prix_promo.toString());

    setDateDebutPromo(
       data.date_debut_promo ? new Date(data.date_debut_promo) : null
          );

    setDateFinPromo(
      data.date_fin_promo ? new Date(data.date_fin_promo) : null
         );

     if(data.heure_debut_promo){
        const [h, m] = data.heure_debut_promo.split(':');
        const d = new Date();
        d.setHours(parseInt(h), parseInt(m), 0, 0);
        setHeureDebutPromo(d);
     }

     if(data.heure_fin_promo){
        const [h, m] = data.heure_fin_promo.split(':');
        const d = new Date();
        d.setHours(parseInt(h), parseInt(m), 0, 0);
        setHeureFinPromo(d);
     }
 }
}
  } catch (error) {
    console.error('Erreur chargement produit:', error);
    Alert.alert('Erreur', `Impossible de charger cet élément`);
  }
};


const pickImage = async () => {
  if (photos_produit.length >= Max_photo) {
    Alert.alert('Limite atteinte', `Vous ne pouvez ajouter que ${Max_photo} photo(s)`);
    return;
  }

  const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();

  if (status !== 'granted') {
    Alert.alert(
      'Permission refusée', 
      'Vous devez autoriser l\'accès à la galerie pour ajouter des photos.'
    );
    return;
  }

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ImagePicker.MediaTypeOptions.Images,
    allowsEditing: true,
    aspect: [4, 3],
    quality: 0.8,
  });

  if (!result.canceled) {
    setPhotos_produit([...photos_produit, result.assets[0].uri]);
  }
};


const removePhoto = (index) => {
 setPhotos_produit(photos_produit.filter((_, i) => i !== index));
};


const uploadPhoto = async (uri, userId, index) => {
try{
const base64 = await FileSystem.readAsStringAsync(uri, {
  encoding: FileSystem.EncodingType.Base64
  
});

const arrayBuffer = decode(base64);
const fileExt = uri.split('.').pop();
const fileName = `${userId}-${Date.now()}-${index}.${fileExt}`;

const  { error: uploadError } = await supabase.storage
.from('produit_photo')
.upload(fileName, arrayBuffer, {contentType: `image/${fileExt}`});

if (uploadError) throw uploadError;

const { data } = supabase.storage.from('produit_photo').getPublicUrl(fileName);

return data.publicUrl;
}catch(error){
    console.error('Erreur upload photo produit:', error);
    return null;
}
};



const handleSubmit = async () => {

if(!nom_produit || !prix_produit || (afficherStock && !stock)) { // MODIFIÉ : stock obligatoire seulement s'il est affiché
  Alert.alert ('Erreur', 'Veuillez remplir tous les champs obligatoires');
  return;
}

if (estImmobilier) {
  if (!surface || !quartier) {
    Alert.alert('Erreur', 'Veuillez renseigner la surface et le quartier.');
    return;
  }
}



try{
setUpLoading(true);

if (!entrepriseId) {
  Alert.alert('Erreur', 'Vous n\'avez pas encore d\'entreprise');
  setUpLoading(false);
  return;
}

const photoUrls = [];
for (let i=0; i < photos_produit.length; i++) {
const uri = photos_produit[i];

if(uri.startsWith('file://') || uri.startsWith('content://')){
const url = await uploadPhoto(photos_produit[i], user.id, i);
if(url) photoUrls.push(url);
}else{
  photoUrls.push(uri);
}
}


let dateDebutComplete = null;
let dateFinComplete = null;

if (enPromo) {
  dateDebutComplete = new Date(dateDebutPromo);
  dateDebutComplete.setHours(
    heureDebutPromo.getHours(),
    heureDebutPromo.getMinutes(),
    0,
    0
  );

  dateFinComplete = new Date(dateFinPromo);
  dateFinComplete.setHours(
    heureFinPromo.getHours(),
    heureFinPromo.getMinutes(),
    0,
    0
  );
}

let detailsObj = null;
if (estImmobilier) {
  detailsObj = {
    typeBien: typeBien,                        
    surface: parseInt(surface) || 0,
    quartier: quartier,
  };
}

const donneesProduit = {
  nom_produit,
  description_pro,
  prix_produit: parseFloat(prix_produit),
  stock: afficherStock ? parseInt(stock) : (parseInt(stock) || 999), // MODIFIÉ : stock caché -> 999 par défaut (ou valeur existante)
  photos_produit: photoUrls.length > 0 ? photoUrls : photos_produit, 

  prix_promo: enPromo ? parseFloat(prixPromo) : null,
  date_debut_promo: enPromo ? dateDebutComplete.toISOString() : null,
  date_fin_promo: enPromo ? dateFinComplete.toISOString() : null,
  heure_debut_promo: enPromo
    ? `${String(heureDebutPromo.getHours()).padStart(2, '0')}:${String(heureDebutPromo.getMinutes()).padStart(2, '0')}:00`
    : null,
  heure_fin_promo: enPromo
    ? `${String(heureFinPromo.getHours()).padStart(2, '0')}:${String(heureFinPromo.getMinutes()).padStart(2, '0')}:00`
    : null,
    details: detailsObj,
};

if (estModification) {
  const { error: produitError } = await supabase
    .from('produits')
    .update(donneesProduit)
    .eq('id', produitId);

  if (produitError) throw produitError;

  Alert.alert('Succès', `${mots.produit.charAt(0).toUpperCase() + mots.produit.slice(1)} mis${mots.produit === 'produit' ? '' : 'e'} à jour !`, [
    { text: 'OK', onPress: () => navigation.goBack() }
  ]);
} else {
  const { error: produitError } = await supabase
    .from('produits')
    .insert({
      ...donneesProduit,
      id_entreprise: entrepriseId,
      actif: true,
    });

  if (produitError) throw produitError;

  Alert.alert('Succès', `${mots.produit.charAt(0).toUpperCase() + mots.produit.slice(1)} ajouté${mots.produit === 'produit' ? '' : 'e'} !`, [
    { text: 'OK', onPress: () => navigation.goBack() }
  ]);
}

}catch(error){
console.error('Erreur ajout de produit:' , error);
Alert.alert('Erreur', `Impossible d'enregistrer ${mots.produit === 'produit' ? 'ce produit' : `cette ${mots.produit}`}`);
}finally{
  setUpLoading(false);
}
};

if (chargementInitial) {
  return (
    <SafeAreaView style={styles.center}>
      <ActivityIndicator size="large" color="#2563EB" />
    </SafeAreaView>
  );
}

const nomLabel = mots.produit.charAt(0).toUpperCase() + mots.produit.slice(1);

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.header}>
            <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
              <Ionicons name="arrow-back" size={24} color="#1A1A2E" />
            </TouchableOpacity>
            <Text style={styles.title}>
              {estModification ? `Modifier ${mots.produit === 'produit' ? 'le' : 'la'} ${mots.produit}` : `Ajouter ${mots.produit === 'produit' ? 'un' : 'une'} ${mots.produit}`}
            </Text>
          </View>

          <View style={styles.form}>
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Nom {mots.produit === 'produit' ? 'du' : 'de la'} {mots.produit} *</Text>
              <TextInput style={styles.input} placeholder={`Ex: ${nomLabel} standard`} value={nom_produit

              } onChangeText={setNom_produit} />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>{mots.description}</Text>
              <TextInput
                style={[styles.input, { height: 80, textAlignVertical: 'top' }]}
                placeholder="Décrivez ce que vous proposez..."
                value={description_pro}
                onChangeText={setDescription_pro}
                multiline
              />
            </View>


            <View style={styles.row}>
              <View style={[styles.inputGroup, styles.halfWidth]}>
                <Text style={styles.label}>{mots.prix}</Text>
                <TextInput style={styles.input} placeholder="5000" keyboardType="numeric" value={prix_produit} onChangeText={setPrix_produit} />
              </View>
              {/* MODIFIÉ : champ stock caché pour Photographe, Immobilier, Services... */}
              {afficherStock && (
                <View style={[styles.inputGroup, styles.halfWidth]}>
                  <Text style={styles.label}>{mots.stock}</Text>
                  <TextInput style={styles.input} placeholder="20" keyboardType="numeric" value={stock} onChangeText={setStock} />
                </View>
              )}
            </View>

            {estImmobilier && (
              <View style={styles.immobilierSection}>
                <Text style={styles.immobilierTitle}>Informations du bien</Text>

                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Type de bien *</Text>
                  <View style={styles.typeRow}>
                    <TouchableOpacity
                      style={[styles.typeBtn, typeBien === 'vente' && styles.typeBtnActif]}
                      onPress={() => setTypeBien('vente')}
                    >
                      <Text style={[styles.typeBtnText, typeBien === 'vente' && styles.typeBtnTextActif]}>
                        Vente
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.typeBtn, typeBien === 'location' && styles.typeBtnActif]}
                      onPress={() => setTypeBien('location')}
                    >
                      <Text style={[styles.typeBtnText, typeBien === 'location' && styles.typeBtnTextActif]}>
                        Location
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>

                <View style={styles.row}>
                  <View style={[styles.inputGroup, styles.halfWidth]}>
                    <Text style={styles.label}>Surface (m²) *</Text>
                    <TextInput
                      style={styles.input}
                      placeholder="Ex: 120"
                      keyboardType="numeric"
                      value={surface}
                      onChangeText={setSurface}
                    />
                  </View>
                  <View style={[styles.inputGroup, styles.halfWidth]}>
                    <Text style={styles.label}>Quartier *</Text>
                    <TextInput
                      style={styles.input}
                      placeholder="Ex: Analakely"
                      value={quartier}
                      onChangeText={setQuartier}
                    />
                  </View>
                </View>
              </View>
            )}

            {/* SECTION PROMO */}
            {afficherPromotion && (
            <View style={styles.promoSection}>
              <TouchableOpacity
                style={styles.promoHeader}
                onPress={() => setEnPromo(!enPromo)}
                activeOpacity={0.7}
              >
                <View style={styles.promoHeaderLeft}>
                  <Ionicons
                    name={enPromo ? 'checkbox' : 'square-outline'}
                    size={22}
                    color={enPromo ? '#2563EB' : '#9CA3AF'}
                  />
                  <View style={{ marginLeft: 10 }}>
                    <Text style={styles.promoTitle}>Mettre en promotion</Text>
                    <Text style={styles.promoSubtitle}>
                      Réduisez le prix pendant une période
                    </Text>
                  </View>
                </View>
                <Ionicons name="pricetag" size={20} color="#EF4444" />
              </TouchableOpacity>

              {enPromo && (
                <View style={styles.promoBody}>
                  <View style={styles.inputGroup}>
                    <Text style={styles.label}>Prix promo (Ar) *</Text>
                    <TextInput
                      style={styles.input}
                      placeholder="Ex: 75000"
                      keyboardType="numeric"
                      value={prixPromo}
                      onChangeText={setPrixPromo}
                    />
                    {prix_produit && prixPromo && parseFloat(prixPromo) < parseFloat(prix_produit) && (
                      <Text style={styles.promoHint}>
                        Réduction : -
                        {Math.round(
                          (1 - parseFloat(prixPromo) / parseFloat(prix_produit)) * 100
                        )}
                        %
                      </Text>
                    )}
                  </View>

                  {/* ⭐ Date + Heure de début */}
                  <View style={styles.row}>
                    <View style={[styles.inputGroup, styles.halfWidth]}>
                      <Text style={styles.label}>Date début *</Text>
                      <TouchableOpacity
                        style={styles.dateBtn}
                        onPress={() => setShowPickerDebut(true)}
                      >
                        <Ionicons name="calendar-outline" size={16} color="#6B7280" />
                        <Text
                          style={[
                            styles.dateBtnText,
                            !dateDebutPromo && styles.dateBtnPlaceholder,
                          ]}
                        >
                          {dateDebutPromo
                            ? dateDebutPromo.toLocaleDateString('fr-FR')
                            : 'Choisir'}
                        </Text>
                      </TouchableOpacity>
                    </View>

                    <View style={[styles.inputGroup, styles.halfWidth]}>
                      <Text style={styles.label}>Heure début *</Text>
                      <TouchableOpacity
                        style={styles.dateBtn}
                        onPress={() => setShowTimePickerDebut(true)}
                      >
                        <Ionicons name="time-outline" size={16} color="#6B7280" />
                        <Text
                          style={[
                            styles.dateBtnText,
                            !heureDebutPromo && styles.dateBtnPlaceholder,
                          ]}
                        >
                          {heureDebutPromo
                            ? `${String(heureDebutPromo.getHours()).padStart(2, '0')}:${String(heureDebutPromo.getMinutes()).padStart(2, '0')}`
                            : 'Choisir'}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>

                  {/* ⭐ Date + Heure de fin */}
                  <View style={styles.row}>
                    <View style={[styles.inputGroup, styles.halfWidth]}>
                      <Text style={styles.label}>Date fin *</Text>
                      <TouchableOpacity
                        style={styles.dateBtn}
                        onPress={() => setShowPickerFin(true)}
                      >
                        <Ionicons name="calendar-outline" size={16} color="#6B7280" />
                        <Text
                          style={[
                            styles.dateBtnText,
                            !dateFinPromo && styles.dateBtnPlaceholder,
                          ]}
                        >
                          {dateFinPromo
                            ? dateFinPromo.toLocaleDateString('fr-FR')
                            : 'Choisir'}
                        </Text>
                      </TouchableOpacity>
                    </View>

                    <View style={[styles.inputGroup, styles.halfWidth]}>
                      <Text style={styles.label}>Heure fin *</Text>
                      <TouchableOpacity
                        style={styles.dateBtn}
                        onPress={() => setShowTimePickerFin(true)}
                      >
                        <Ionicons name="time-outline" size={16} color="#6B7280" />
                        <Text
                          style={[
                            styles.dateBtnText,
                            !heureFinPromo && styles.dateBtnPlaceholder,
                          ]}
                        >
                          {heureFinPromo
                            ? `${String(heureFinPromo.getHours()).padStart(2, '0')}:${String(heureFinPromo.getMinutes()).padStart(2, '0')}`
                            : 'Choisir'}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>

                  {showPickerDebut && (
                    <DateTimePicker
                      value={dateDebutPromo || new Date()}
                      mode="date"
                      display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                      minimumDate={new Date()}
                      onChange={(event, selectedDate) => {
                        if (Platform.OS === 'android') setShowPickerDebut(false);
                        if (event.type === 'dismissed') return;
                        if (selectedDate) setDateDebutPromo(selectedDate);
                      }}
                    />
                  )}

                  {showPickerFin && (
                    <DateTimePicker
                      value={dateFinPromo || dateDebutPromo || new Date()}
                      mode="date"
                      display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                      minimumDate={dateDebutPromo || new Date()}
                      onChange={(event, selectedDate) => {
                        if (Platform.OS === 'android') setShowPickerFin(false);
                        if (event.type === 'dismissed') return;
                        if (selectedDate) setDateFinPromo(selectedDate);
                      }}
                    />
                  )}

                  {showTimePickerDebut && (
                    <DateTimePicker
                      value={heureDebutPromo || new Date()}
                      mode="time"
                      display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                      is24Hour={true}
                      onChange={(event, selectedTime) => {
                        if (Platform.OS === 'android') setShowTimePickerDebut(false);
                        if (event.type === 'dismissed') return;
                        if (selectedTime) setHeureDebutPromo(selectedTime);
                      }}
                    />
                  )}

                 
                  {showTimePickerFin && (
                    <DateTimePicker
                      value={heureFinPromo || heureDebutPromo || new Date()}
                      mode="time"
                      display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                      is24Hour={true}
                      onChange={(event, selectedTime) => {
                        if (Platform.OS === 'android') setShowTimePickerFin(false);
                        if (event.type === 'dismissed') return;
                        if (selectedTime) setHeureFinPromo(selectedTime);
                      }}
                    />
                  )}
                </View>
              )}
            </View>
            )}
            {/* MODIFIÉ : fin du bloc promo conditionnel */}

   <View style={styles.inputGroup}>
  <Text style={styles.label}>Photos ({photos_produit.length}/{Max_photo})</Text>

  {photos_produit.length === 0 ? (
    <TouchableOpacity style={styles.photoButton} onPress={pickImage}>
      <Text style={styles.photoButtonText}>📷 Choisir des photos</Text>
    </TouchableOpacity>
  ) : (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
      {photos_produit.map((uri, index) => (
        <View key={index} style={styles.photoPreviewWrap}>
          <Image source={{ uri }} style={styles.photoPreview} />
          <TouchableOpacity style={styles.removePhotoBtn} onPress={() => removePhoto(index)}>
            <Ionicons name="close-circle" size={22} color="#DC2626" />
          </TouchableOpacity>
        </View>
      ))}
      {photos_produit.length < Max_photo && (
        <TouchableOpacity style={styles.addPhotoBtn} onPress={pickImage}>
          <Ionicons name="add" size={30} color="#9CA3AF" />
        </TouchableOpacity>
      )}
    </View>
  )}
</View>
            <TouchableOpacity
              style={[styles.submitButton, upLoading && { opacity: 0.6 }]}
              onPress={handleSubmit}
              disabled={upLoading}
            >
              <Text style={styles.submitButtonText}>
                {upLoading
                   ? 'Enregistrement...'
                   : estModification ? 'Mettre à jour' : `Enregistrer ${mots.produit === 'produit' ? 'le produit' : `la ${mots.produit}`}`}
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
    addPhotoBtn: {
    width: 90,
    height: 90,
    borderRadius: 8,
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderStyle: 'dashed',
    justifyContent: 'center',
    alignItems: 'center',
  }, 
  container: { flex: 1, backgroundColor: '#F9FAFB' },
  scrollContent: { padding: 16, paddingBottom: 40 },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 20 },
  backButton: { padding: 4 },
  title: { fontSize: 22, fontWeight: 'bold', color: '#111827', marginLeft: 12 },
  form: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  inputGroup: { marginBottom: 12 },
  row: { flexDirection: 'row', gap: 12 },
  halfWidth: { flex: 1 },
  label: { fontSize: 14, fontWeight: '500', color: '#374151', marginBottom: 6 },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    color: '#111827',
  },
  photoButton: {
    backgroundColor: '#F5F6FA',
    borderRadius: 8,
    padding: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#ddd',
    marginBottom: 8,
  },
  photoButtonText: { fontSize: 14, color: '#1E3A5F' },
  changePhotoButton: {
  marginTop: 8,
  paddingVertical: 8,
  alignItems: 'center',
},
changePhotoButtonText: {
  fontSize: 13,
  color: '#2563EB',
  fontWeight: '500',
},
  photosRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  photoPreviewWrap: { position: 'relative' },
  photoPreview: { width: 90, height: 90, borderRadius: 8 },
  removePhotoBtn: {
    position: 'absolute',
    top: -8,
    right: -8,
    backgroundColor: '#fff',
    borderRadius: 11,
  },
  submitButton: {
    backgroundColor: '#2563EB',
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 8,
  },
  submitButtonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '600' },
  center:{
    flex:1,
    justifyContent:'center',
    alignItems:'center'
  },
  helperText: {fontSize: 12, color: "#9CA3AF", marginTop: 4},

  // ⭐ PROMO
  promoSection: {
    backgroundColor: '#FEF3C7',
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  promoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  promoHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  promoTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#92400E',
  },
  promoSubtitle: {
    fontSize: 11,
    color: '#B45309',
    marginTop: 1,
  },
  promoBody: {
    marginTop: 14,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: '#FDE68A',
  },
  promoHint: {
    fontSize: 12,
    fontWeight: '700',
    color: '#16A34A',
    marginTop: 6,
  },
  dateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  dateBtnText: {
    fontSize: 14,
    color: '#111827',
    flex: 1,
  },
  dateBtnPlaceholder: {
    color: '#9CA3AF',
  },
  immobilierSection: {
    backgroundColor: '#EFF6FF',
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  immobilierTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1E40AF',
    marginBottom: 12,
  },
  typeRow: {
    flexDirection: 'row',
    gap: 8,
  },
  typeBtn: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    backgroundColor: '#fff',
  },
  typeBtnActif: {
    backgroundColor: '#2563EB',
    borderColor: '#2563EB',
  },
  typeBtnText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#374151',
  },
  typeBtnTextActif: {
    color: '#FFFFFF',
  },
});