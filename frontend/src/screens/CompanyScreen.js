import React, { useState, useEffect, useCallback, useMemo, memo } from 'react';
import {
  View,
  Text,
  Image,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Linking,
  ActivityIndicator,
  TextInput,
  Alert,
  Modal,
  Platform,
  FlatList,
  RefreshControl
} from 'react-native';
import * as Location from 'expo-location';
import MapView, { Marker } from 'react-native-maps';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRoute, useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../lib/supabase';
import NetInfo from '@react-native-community/netinfo';
import { setCache, getCache } from '../database/Offlinecache';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { getConfigCategorie } from '../Config/categorieConfig';
import DateTimePicker from '@react-native-community/datetimepicker';
import {
  partagerNatif,
  messageEntreprise,
  messageProduit,
} from '../lib/shareHelper';



function renderStars(n, size = 16) {
  const stars = [];
  for (let i = 0; i < 5; i++) {
    stars.push(
      <Ionicons
        key={i}
        name={i < Math.floor(n) ? 'star' : i < n ? 'star-half' : 'star-outline'}
        size={size}
        color="#f39c12"
      />
    );
  }
  return stars;
}


function distanceKm(a, b) {
  const R = 6371;
  const dLat = ((b.latitude - a.latitude) * Math.PI) / 180;
  const dLon = ((b.longitude - a.longitude) * Math.PI) / 180;
  const x =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((a.latitude * Math.PI) / 180) *
      Math.cos((b.latitude * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
}


function positionEntreprise(e) {
  const gps =
    e?.latitude && e?.longitude
      ? { latitude: Number(e.latitude), longitude: Number(e.longitude) }
      : null;
  const centre =
    e?.ville_latitude && e?.ville_longitude
      ? { latitude: Number(e.ville_latitude), longitude: Number(e.ville_longitude) }
      : null;
  if (!centre) return gps;
  if (!gps || distanceKm(centre, gps) > 30) return centre;
  return gps;
}

const CompanyMapPreview = memo(function CompanyMapPreview({
  latitude,
  longitude,
  onPress,
}) {
  const region = useMemo(
    () => ({
      latitude: latitude || -21.4526,
      longitude: longitude || 47.0855,
      latitudeDelta: 0.008,
      longitudeDelta: 0.008,
    }),
    [latitude, longitude]
  );

  return (
    <TouchableOpacity
      style={styles.locationCard}
      onPress={onPress}
      activeOpacity={0.85}
    >
      <MapView
        style={styles.locationMap}
        scrollEnabled={false}
        zoomEnabled={false}
        rotateEnabled={false}
        pitchEnabled={false}
        pointerEvents="none"
        region={region}
      >
        {latitude && longitude && (
          <Marker coordinate={{ latitude, longitude }} />
        )}
      </MapView>

      <View style={styles.locationOverlay}>
        <Ionicons name="navigate" size={14} color="#fff" />
        <Text style={styles.locationOverlayText}>Voir sur la carte</Text>
      </View>
    </TouchableOpacity>
  );
});

const ProductRow = memo(function ProductRow({
  produit,
  estComplet,
  motsProduit,
  onOpen,
}) {
  const enPromo = estEnPromoActive(produit);
  const reduction = enPromo
    ? calcReduction(produit.prix_produit, produit.prix_promo)
    : 0;

  const handlePress = useCallback(() => {
    if (estComplet) {
      Alert.alert(
        'Non disponible',
        `"${produit.nom_produit}" est complet à ces dates. Essayez d'autres dates.`
      );
      return;
    }
    onOpen(produit);
  }, [estComplet, produit, onOpen]);

  return (
    <TouchableOpacity
      style={[styles.produitCard, estComplet && styles.produitRowComplet]}
      onPress={handlePress}
      activeOpacity={estComplet ? 1 : 0.7}
    >
      {produit.photos_produit && produit.photos_produit.length > 0 ? (
        <Image
          source={{ uri: produit.photos_produit[0] }}
          style={[styles.produitThumb, estComplet && { opacity: 0.4 }]}
        />
      ) : (
        <View
          style={[
            styles.produitThumb,
            styles.produitThumbPlaceholder,
            estComplet && { opacity: 0.4 },
          ]}
        >
          <Ionicons name="image-outline" size={24} color="#9CA3AF" />
        </View>
      )}

      <View style={styles.produitInfo}>
        <View style={styles.produitNomRow}>
          <Text
            style={[styles.produitName, estComplet && { color: '#9CA3AF' }]}
            numberOfLines={1}
          >
            {produit.nom_produit}
          </Text>
          {enPromo && !estComplet && (
            <View style={styles.badgePromo}>
              <Ionicons name="pricetag" size={9} color="#B45309" />
              <Text style={styles.badgePromoText}>-{reduction}%</Text>
            </View>
          )}
        </View>

         <Text style={styles.produitDetails} numberOfLines={1}>
          {estComplet
            ? ' Complet à ces dates'
            : enPromo
            ? `Jusqu'au ${new Date(produit.date_fin_promo).toLocaleDateString(
                'fr-FR',
                { day: '2-digit', month: 'short' }
              )}${
                produit.heure_fin_promo
                  ? ` à ${produit.heure_fin_promo.slice(0, 5)}`
                  : ''
              }`
            : produit.description_pro || `${motsProduit} disponible`}
        </Text>
      </View>

      <View style={styles.produitPriceBlock}>
        {enPromo && !estComplet ? (
          <>
            <Text style={styles.produitPriceOld}>
              {Number(produit.prix_produit).toLocaleString('fr-FR')} Ar
            </Text>
            <Text style={styles.produitPricePromo}>
              {Number(produit.prix_promo).toLocaleString('fr-FR')} Ar
            </Text>
          </>
        ) : (
          <>
            <Text
              style={[styles.produitPrice, estComplet && { color: '#9CA3AF' }]}
            >
              {Number(produit.prix_produit).toLocaleString('fr-FR')} Ar
            </Text>
            <Text style={styles.produitPriceSub}>par unité</Text>
          </>
        )}
      </View>
    </TouchableOpacity>
  );
});

const AvisItem = memo(function AvisItem({ avis, onSignaler, user }) {
  const estMonAvis = user && avis.id_utilisateur === user.id;

  return (
    <View style={styles.avisItem}>
      <View style={styles.avisHeader}>
        <View style={styles.avisAuthorRow}>
          <View style={styles.avisAvatar}>
            <Text style={styles.avisAvatarText}>
              {avis.nom_utilisateur?.charAt(0)?.toUpperCase() || '?'}
            </Text>
          </View>
          <Text style={styles.avisNom}>{avis.nom_utilisateur}</Text>
        </View>
        <View style={styles.avisRight}>
          <View style={styles.avisStars}>{renderStars(avis.note, 12)}</View>
          {!estMonAvis && (
            <TouchableOpacity
              style={styles.avisSignalerBtn}
              onPress={() => onSignaler(avis)}
              activeOpacity={0.7}
            >
              <Ionicons name="flag-outline" size={14} color="#9CA3AF" />
            </TouchableOpacity>
          )}
        </View>
      </View>
      <Text style={styles.avisCommentaire}>{avis.commentaire}</Text>
      <Text style={styles.avisDate}>
        {new Date(avis.date_avis).toLocaleDateString('fr-FR', {
          day: '2-digit',
          month: 'long',
          year: 'numeric',
        })}
      </Text>
    </View>
  );
});

function formatDateFr(date) {
  if (!date) return null;
  return date.toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}


function estEnPromoActive(produit) {
  if (produit.prix_promo == null) return false;

  if (
    !produit.date_debut_promo ||
    !produit.date_fin_promo
  ) {
    return false;
  }

  const maintenant = Date.now();

  const debut = new Date(
    produit.date_debut_promo
  ).getTime();

  const fin = new Date(
    produit.date_fin_promo
  ).getTime();

  if (
    !Number.isFinite(debut) ||
    !Number.isFinite(fin)
  ) {
    return false;
  }

  return debut <= maintenant && maintenant <= fin;
}


function calcReduction(prixNormal, prixPromo) {
if(!prixNormal || !prixPromo) return 0;

return Math.round((1 - prixPromo / prixNormal) * 100)

}



export default function CompanyScreen() {
  const { user } = useAuth();
  const route = useRoute();
  const navigation = useNavigation();
  const { id } = route.params;

  const [entreprise, setEntreprise] = useState(null);
  const [loading, setLoading] = useState(true);
  const [userLocation, setUserLocation] = useState(null);
  const [note, setNote] = useState(0);
  const [commentaire, setCommentaire] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [avisList, setAvisList] = useState([]);
  const [noteMoyenne, setNoteMoyenne] = useState(0);
  const [nbAvis, setNbAvis] = useState(0);
  const [produits, setProduits] = useState([]);
  const [loadingProduits, setLoadingProduits] = useState(true);

   const [refreshing, setRefreshing] = useState(false);
  const [estFavori, setEstFavori] = useState(false);
  const [loadingFavori, setLoadingFavori] = useState(false);

  
const [modalSignalementVisible, setModalSignalementVisible] = useState(false);
const [signalementCible, setSignalementCible] = useState(null);
const [raisonSignalement, setRaisonSignalement] = useState(null);
const [commentaireSignalement, setCommentaireSignalement] = useState('');
const [submittingSignalement, setSubmittingSignalement] = useState(false);


const [modalDevisVisible, setModalDevisVisible] = useState(false);
const [devisProduit, setDevisProduit] = useState(null); // MODIFIÉ : produit/bien concerné par la demande (facultatif)
const [devisDescription, setDevisDescription] = useState('');
const [devisBudget, setDevisBudget] = useState('');
const [devisDate, setDevisDate] = useState(null);
const [devisTelephone, setDevisTelephone] = useState('');
const [showDateDevis, setShowDateDevis] = useState(false);
const [submittingDevis, setSubmittingDevis] = useState(false);



 const [trajets, setTrajets] = useState([]);
 const [vehicules, setVehicules] = useState([]);
 const [loadingTransport, setLoadingTransport] = useState(false);

  const [modalRechercheVisible, setModalRechercheVisible] = useState(false);
  const [villesDepart, setVillesDepart] = useState([]);
  const [villesArrivee, setVillesArrivee] = useState([]); 
  const [rechercheDepart, setRechercheDepart] = useState(null);
  const [rechercheArrivee, setRechercheArrivee] = useState(null);
  const [rechercheDate, setRechercheDate] = useState(null);
  const [rechercheActive, setRechercheActive] = useState(false);
  const [resultatsRecherche, setResultatsRecherche] = useState([]);
  const [loadingRecherche, setLoadingRecherche] = useState(false);
  const [pickerType, setPickerType] = useState(null); // 'depart' | 'arrivee' | 'date' | null

  const [produitSelectionne, setProduitSelectionne] = useState(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [dateDebut, setDateDebut] = useState(null);
  const [dateFin, setDateFin] = useState(null);
  const [showPickerDebut, setShowPickerDebut] = useState(false);
  const [showPickerFin, setShowPickerFin] = useState(false);
  const [rechercheFaite, setRechercheFaite] = useState(false);

  const { addToCart } = useCart();

  const config = useMemo(
    () => getConfigCategorie(entreprise?.categorie || null),
    [entreprise?.categorie]
  );

  const mode = config.mode;

  const mots = config.vocabulaire;
  const besoinDuree = config.besoinDuree;
  const estTransport = entreprise?.categorie?.trim().toLowerCase() === 'transport';


  const loadProduits = useCallback(async (entrepriseId, debut = null, fin = null) => {
    try {
      setLoadingProduits(true);

      const netState = await NetInfo.fetch();
      const cacheKey = `produits_${entrepriseId}`;

   
      if (!netState.isConnected && !debut && !fin) {
        const cached = await getCache(cacheKey);
        if (cached) setProduits(cached);
        return;
      }

      const { data, error } = await supabase.rpc(
        'produits_disponibles_pour_dates',
        {
          p_id_entreprise: entrepriseId,
          p_date_debut: debut ? debut.toISOString() : null,
          p_date_fin: fin ? fin.toISOString() : null,
        }
      );

      if (error) throw error;
      setProduits(data || []);

      
      if (!debut && !fin) {
        await setCache(cacheKey, data || []);
      }
    } catch (error) {
      console.error('Erreur chargement produits:', error);

      if (!debut && !fin) {
        const cached = await getCache(`produits_${entrepriseId}`);
        if (cached) setProduits(cached);
      }
    } finally {
      setLoadingProduits(false);
    }
  }, []);

 
  const loadTransport = useCallback(async (entrepriseId) => {
    try {
      setLoadingTransport(true);

      const { data: veh, error: errVeh } = await supabase
        .from('vehicules')
        .select('*')
        .eq('id_entreprise', entrepriseId);

      if (errVeh) throw errVeh;
      setVehicules(veh || []);

      if (veh && veh.length > 0) {
        const idsVehicules = veh.map((v) => v.id_vehicule);

        const madaOffsetMs = 3 * 60 * 60 * 1000;
        const maintenantMada = new Date(Date.now() + madaOffsetMs);
        const aujourdhuiMada = maintenantMada.toISOString().split('T')[0];

        const { data: trj, error: errTrj } = await supabase
          .from('trajets')
          .select('*, vehicules(nom, prix_place)')
          .in('id_vehicule', idsVehicules)
          .gte('date_depart', aujourdhuiMada)
          .order('date_depart', { ascending: true })
          .order('heure_depart', { ascending: true });

        if (errTrj) throw errTrj;

        
        const heureMada = maintenantMada.toISOString().split('T')[1].slice(0, 5);

        const trajetsFuturs = (trj || []).filter((t) => {
          if (t.date_depart > aujourdhuiMada) return true;
          const heureTrajet = (t.heure_depart || '00:00').slice(0, 5);
          return heureTrajet >= heureMada;
        });

        setTrajets(trajetsFuturs);

      const setDepart = new Set();
        const setArrivee = new Set();
        trajetsFuturs.forEach((t) => {
          if (t.ville_depart) setDepart.add(t.ville_depart.trim());
          if (t.ville_arrivee) setArrivee.add(t.ville_arrivee.trim());
        });
        setVillesDepart(Array.from(setDepart).sort());
       
        console.log('Total trajets futurs:', trajetsFuturs.length);
        console.log('Villes départ:', Array.from(setDepart));
        console.log('Villes arrivée:', Array.from(setArrivee));
        console.log('Trajets:', trajetsFuturs.map(t => ({
        id: t.id_trajet,
        de: t.ville_depart,
        vers: t.ville_arrivee,
        date: t.date_depart,
      })));
        setVillesArrivee(Array.from(setArrivee).sort());
      } else {
        setTrajets([]);
        setVillesDepart([]);
        setVillesArrivee([]);
      }
    } catch (error) {
      console.error('Erreur chargement transport:', error);
    } finally {
      setLoadingTransport(false);
    }
  }, []);


   const loadAvis = useCallback(async (entrepriseId) => {
    try {
      const netState = await NetInfo.fetch();
      const cacheKey = `avis_${entrepriseId}`;

    
      if (!netState.isConnected) {
        const cached = await getCache(cacheKey);
        if (cached) {
          setAvisList(cached);
          setNbAvis(cached.length);
          if (cached.length > 0) {
            const total = cached.reduce((sum, a) => sum + a.note, 0);
            setNoteMoyenne(total / cached.length);
          }
        }
        return;
      }

      const { data, error } = await supabase
        .from('avis')
        .select('*, utilisateurs (nom)')
        .eq('id_entreprise', entrepriseId)
        .order('date_avis', { ascending: false });

      if (error) throw error;

      const result = (data || []).map((a) => ({
        ...a,
        nom_utilisateur: a.utilisateurs?.nom || 'Anonyme',
      }));

      setAvisList(result);
      setNbAvis(result.length);

      if (result.length > 0) {
        const total = result.reduce((sum, a) => sum + a.note, 0);
        setNoteMoyenne(total / result.length);
      } else {
        setNoteMoyenne(0);
      }

      await setCache(cacheKey, result);
    } catch (error) {
      console.error('Erreur chargement avis:', error);
  
      const cached = await getCache(`avis_${entrepriseId}`);
      if (cached) {
        setAvisList(cached);
        setNbAvis(cached.length);
      }
    }
  }, []); 

  const submitAvis = useCallback(async () => {
    if (!user) {
      Alert.alert('Erreur', 'Vous devez être connecté pour laisser un avis');
      return;
    }
    if (note === 0) {
      Alert.alert('Erreur', 'Veuillez sélectionner une note');
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await supabase.from('avis').insert({
        id_utilisateur: user.id,
        id_entreprise: entreprise.id,
        note,
        commentaire,
      });
      if (error) throw error;

      Alert.alert('Succès', "L'avis a bien été enregistré");
      setNote(0);
      setCommentaire('');
      await loadAvis(entreprise.id);
    } catch (error) {
      console.error('Erreur:', error);
      Alert.alert('Erreur', "Impossible d'enregistrer votre avis");
    } finally {
      setSubmitting(false);
    }
  }, [user, note, commentaire, entreprise, loadAvis]);

  const shareWhatsApp = useCallback(() => {
    const message = messageEntreprise(entreprise, noteMoyenne);
    partagerNatif(message, `Partager ${entreprise.nom}`);
  }, [entreprise, noteMoyenne]);

    const openItineraire = useCallback(() => {
    const pos = positionEntreprise(entreprise);
    if(!pos) return;
    const destination = pos
      ? `${pos.latitude},${pos.longitude}`
      : encodeURIComponent(`${entreprise.adresse || ''}, ${entreprise.ville || ''}, Madagascar`);
    const origin = userLocation
      ? `&origin=${userLocation.latitude},${userLocation.longitude}`
      : '';
    Linking.openURL(`https://www.google.com/maps/dir/?api=1${origin}&destination=${destination}`);
  }, [userLocation, entreprise]);
  const onChangeDateDebut = useCallback((event, selectedDate) => {
    if (Platform.OS === 'android') setShowPickerDebut(false);
    if (event.type === 'dismissed') return;
    if (selectedDate) {
      setDateDebut(selectedDate);
      setDateFin((prevFin) => (prevFin && prevFin < selectedDate ? null : prevFin));
    }
  }, []);

  const onChangeDateFin = useCallback((event, selectedDate) => {
    if (Platform.OS === 'android') setShowPickerFin(false);
    if (event.type === 'dismissed') return;
    if (selectedDate) setDateFin(selectedDate);
  }, []);

  const handleRechercher = useCallback(async () => {
    if (!dateDebut || !dateFin) {
      Alert.alert(
        'Dates manquantes',
        'Veuillez sélectionner la date de début et la date de fin '
      );
      return;
    }

    if (dateFin < dateDebut) {
      Alert.alert('Date incohérentes', 'La date de fin doit être après la date de début');
      return;
    }

    setRechercheFaite(true);
    await loadProduits(entreprise.id, dateDebut, dateFin);
  }, [dateDebut, dateFin, entreprise, loadProduits]);

  const effacerRecherche = useCallback(async () => {
    setDateDebut(null);
    setDateFin(null);
    setRechercheFaite(false);
    await loadProduits(entreprise.id);
  }, [entreprise, loadProduits]);

  const ouvrirModale = useCallback((produit) => {
    setProduitSelectionne(produit);
    setModalVisible(true);
  }, []);

  const fermerModale = useCallback(() => {
    setModalVisible(false);
    setProduitSelectionne(null);
  }, []);

  const handleActionProduit = useCallback(
    (produit) => {
      // MODIFIÉ : catégories "devis" -> on ouvre le formulaire de demande au lieu du panier
      if (mode === 'devis') {
        setDevisProduit(produit);
        fermerModale();
        setModalDevisVisible(true);
        return;
      }
      if (besoinDuree) {
        fermerModale();
        navigation.navigate('Order', {
          produitDirect: {
            id: produit.id,
            nom_produit: produit.nom_produit,
            prix_produit: produit.prix_produit,
            quantite: 1,
            photos_produit: produit.photos_produit,
          },
          idEntreprise: entreprise.id,
          dateDebut: dateDebut ? dateDebut.toISOString() : null,
          dateFin: dateFin ? dateFin.toISOString() : null,
        });
      } else {
        addToCart(produit);
        fermerModale();
        Alert.alert(
          '🛒 Ajouté',
          `${produit.nom_produit} a été ajouté à votre ${mots.panier}`
        );
      }
    },
    [mode, besoinDuree, navigation, entreprise, dateDebut, dateFin, addToCart, mots, fermerModale]
  );

  
  const ouvrirModaleRecherche = useCallback(() => {
    setModalRechercheVisible(true);
  }, []);

  const fermerModaleRecherche = useCallback(() => {
    setModalRechercheVisible(false);
    setPickerType(null);
  }, []);

  const handleRechercheTransport = useCallback(() => {
    if (!rechercheDepart && !rechercheArrivee && !rechercheDate) {
      Alert.alert(
        'Recherche vide',
        'Veuillez choisir au moins une ville ou une date.'
      );
      return;
    }

    setLoadingRecherche(true);

      const resultats = trajets.filter((t) => {
      if (rechercheDepart && t.ville_depart?.trim() !== rechercheDepart)
        return false;
      if (rechercheArrivee && t.ville_arrivee?.trim() !== rechercheArrivee)
        return false;
      if (rechercheDate) {
        const dateTrajet = new Date(t.date_depart);
        const memeJour =
          dateTrajet.getFullYear() === rechercheDate.getFullYear() &&
          dateTrajet.getMonth() === rechercheDate.getMonth() &&
          dateTrajet.getDate() === rechercheDate.getDate();
        if (!memeJour) return false;
      }
      return true;
    });

    setResultatsRecherche(resultats);
    setRechercheActive(true);
    setLoadingRecherche(false);
    setModalRechercheVisible(false);
  }, [trajets, rechercheDepart, rechercheArrivee, rechercheDate]);

  const effacerRechercheTransport = useCallback(() => {
    setRechercheDepart(null);
    setRechercheArrivee(null);
    setRechercheDate(null);
    setResultatsRecherche([]);
    setRechercheActive(false);
  }, []);


  const villesArriveeDispo = useMemo(() => {
    if (!rechercheDepart) return villesArrivee;

    const set = new Set();
    trajets.forEach((t) => {
      if (t.ville_depart?.trim() === rechercheDepart && t.ville_arrivee) {
        set.add(t.ville_arrivee.trim());
      }
    });
    return Array.from(set).sort();
  }, [trajets, rechercheDepart, villesArrivee]);;


  useEffect(() => {
    const loadCompany = async () => {
      try {
        const netState = await NetInfo.fetch();
        const cacheKey = `entreprise_${id}`;


        if (!netState.isConnected) {
          const cached = await getCache(cacheKey);
          if (cached) {
            setEntreprise(cached);
            await Promise.all([
              loadAvis(cached.id),
              loadProduits(cached.id),
            ]);
          }
          setLoading(false);
          return;
        }

        const { data, error } = await supabase
          .from('entreprises')
          .select('*, villes(nom, latitude, longitude), categories(nom)')
          .eq('id', id)
          .maybeSingle();

        if (error) throw error;
        if (data) {
          const e = {
            ...data,
            ville: data.villes?.nom || '',
            ville_latitude: data.villes?.latitude,
            ville_longitude: data.villes?.longitude,
            categorie: data.categories?.nom || '',
          };
           setEntreprise(e);
          await setCache(`entreprise_${id}`, e);

          const estTransportCat =
            e.categorie?.trim().toLowerCase() === 'transport';

          await Promise.all([
            loadAvis(e.id),
            loadProduits(e.id),
            estTransportCat ? loadTransport(e.id) : Promise.resolve(),
          ]);

          
          if (user) {
            const { data: fav } = await supabase
              .from('favoris')
              .select('id')
              .eq('id_utilisateur', user.id)
              .eq('id_entreprise', e.id)
              .maybeSingle();
            setEstFavori(!!fav);
          }
        }
      } catch (error) {
        console.error('Erreur chargement entreprise:', error);
         const cached = await getCache(`entreprise_${id}`);
        if (cached) {
          setEntreprise(cached);
          await Promise.all([
            loadAvis(cached.id),
            loadProduits(cached.id),
          ]);
        }
      } finally {
        setLoading(false);
      }
    };
    loadCompany();
  }, [id, loadAvis, loadProduits, loadTransport, user]);

  useEffect(() => {
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') return;
      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      setUserLocation({
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
      });
    })();
  }, []);

  const keyExtractorProduit = useCallback((item) => String(item.id), []);

  const renderProduitItem = useCallback(
    ({ item }) => (
      <ProductRow
        produit={item}
        estComplet={rechercheFaite && (item.places_restantes || 0) <= 0}
        motsProduit={mots.produit}
        onOpen={ouvrirModale}
      />
    ),
    [rechercheFaite, mots.produit, ouvrirModale]
  );

    
  const verifierFavori = useCallback(async () => {
    if (!user) return;
    try {
      const { data, error } = await supabase
        .from('favoris')
        .select('id')
        .eq('id_utilisateur', user.id)
        .eq('id_entreprise', id)
        .maybeSingle();

      if (error) throw error;
      setEstFavori(!!data);
    } catch (error) {
      console.error('Erreur vérif favori:', error);
    }
  }, [user, id]);

  const toggleFavori = useCallback(async () => {
    if (!user) {
      Alert.alert(
        'Connexion requise',
        'Connectez-vous pour ajouter cette entreprise à vos favoris.'
      );
      return;
    }

    setLoadingFavori(true);
    try {
      if (estFavori) {
      
        const { error } = await supabase
          .from('favoris')
          .delete()
          .eq('id_utilisateur', user.id)
          .eq('id_entreprise', id);

        if (error) throw error;
        setEstFavori(false);
      } else {
   
        const { error } = await supabase
          .from('favoris')
          .insert({
            id_utilisateur: user.id,
            id_entreprise: id,
          });

        if (error) throw error;
        setEstFavori(true);
      }
    } catch (error) {
      console.error('Erreur toggle favori:', error);
      Alert.alert('Erreur', 'Impossible de mettre à jour vos favoris.');
    } finally {
      setLoadingFavori(false);
    }
  }, [user, id, estFavori]);


  const RAISONS_SIGNALEMENT = [
    { key: 'contenu_abusif', label: 'Contenu abusif / insultant' },
    { key: 'info_fausse', label: 'Information fausse' },
    { key: 'photo_non_conforme', label: 'Photo non conforme' },
    { key: 'arnaque', label: 'Arnaque / fraude' },
    { key: 'autre', label: 'Autre' },
  ];

  const ouvrirModalSignalement = useCallback((type, cible) => {
    if (!user) {
      Alert.alert(
        'Connexion requise',
        'Connectez-vous pour signaler un contenu.'
      );
      return;
    }
    setSignalementCible({ type, ...cible });
    setRaisonSignalement(null);
    setCommentaireSignalement('');
    setModalSignalementVisible(true);
  }, [user]);

  const fermerModalSignalement = useCallback(() => {
    setModalSignalementVisible(false);
    setSignalementCible(null);
    setRaisonSignalement(null);
    setCommentaireSignalement('');
  }, []);

  const envoyerSignalement = useCallback(async () => {
    if (!raisonSignalement) {
      Alert.alert('Erreur', 'Veuillez choisir une raison.');
      return;
    }

    setSubmittingSignalement(true);
    try {
      const { error } = await supabase.from('signalements').insert({
        id_utilisateur: user.id,
        type: signalementCible.type,
        id_cible: String(signalementCible.id),
        raison: raisonSignalement,
        commentaire: commentaireSignalement.trim() || null,
      });

      if (error) throw error;

      fermerModalSignalement();
      Alert.alert(
        'Signalement envoyé',
        'Merci, votre signalement a été transmis à un administrateur.'
      );
    } catch (error) {
      console.error('Erreur signalement:', error);
      Alert.alert('Erreur', "Impossible d'envoyer votre signalement.");
    } finally {
      setSubmittingSignalement(false);
    }
  }, [user, raisonSignalement, commentaireSignalement, signalementCible, fermerModalSignalement]);


 
const onRefresh = useCallback(async () => {
  setRefreshing(true);
  try {
    if (entreprise?.id) {
      await Promise.all([
        loadProduits(entreprise.id),
        loadAvis(entreprise.id),
      ]);
    }
  } finally {
    setRefreshing(false);
  }
}, [entreprise?.id, loadProduits, loadAvis]);


const envoyerDemandeDevis = useCallback(async () => {
  if (!user) {
    Alert.alert('Connexion requise', 'Connectez-vous pour envoyer une demande.');
    return;
  }
  if (!devisDescription.trim()) {
    Alert.alert('Erreur', 'Décrivez ce que vous souhaitez.');
    return;
  }

  setSubmittingDevis(true);
  try {
    const { error } = await supabase.from('demandes_service').insert({
      id_utilisateur: user.id,
      id_entreprise: entreprise.id,
      description: devisDescription.trim(),
      budget_max: devisBudget ? parseFloat(devisBudget) : null,
      date_souhaitee: devisDate ? devisDate.toISOString() : null,
      telephone_contact: devisTelephone.trim() || null,
      statut: 'nouvelle',
      id_produit: devisProduit?.id || null,        // MODIFIÉ
      type_demande: config.typeDemande || 'devis', // MODIFIÉ
    });
    if (error) throw error;

  
    try {
      const { data: entData } = await supabase
        .from('entreprises')
        .select('utilisateur_id')
        .eq('id', entreprise.id)
        .maybeSingle();
      if (entData?.utilisateur_id) {
        await supabase.from('notifications').insert({
          utilisateur_id: entData.utilisateur_id,
          titre: 'Nouvelle demande de service',
          message: `${user.nom || 'Un client'} : "${devisDescription.slice(0, 60)}..."`,
          lue: false,
        });
      }
    } catch (e) {
      console.error('Erreur notif (non bloquant):', e);
    }

    setDevisDescription('');
    setDevisBudget('');
    setDevisDate(null);
    setDevisTelephone('');
    setDevisProduit(null); // MODIFIÉ
    setModalDevisVisible(false);
    Alert.alert('Demande envoyée', 'Le professionnel vous contactera bientôt.');
  } catch (error) {
    console.error('Erreur devis:', error);
    Alert.alert('Erreur', "Impossible d'envoyer votre demande.");
  } finally {
    setSubmittingDevis(false);
  }
}, [user, entreprise, devisDescription, devisBudget, devisDate, devisTelephone, devisProduit, config]); // MODIFIÉ

  if (loading) {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator size="large" color="#2563EB" />
      </SafeAreaView>
    );
  }

  if (!entreprise) {
    return (
      <SafeAreaView style={styles.center}>
        <Text style={styles.errorText}>Entreprise non trouvée</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <FlatList
        data={produits}
        keyExtractor={keyExtractorProduit}
        renderItem={renderProduitItem}
        showsVerticalScrollIndicator={false}
            refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={['#2563EB']}
            tintColor="#2563EB"
          />
        }

        removeClippedSubviews={Platform.OS === 'android'}
        initialNumToRender={6}
        maxToRenderPerBatch={6}
        windowSize={7}
        updateCellsBatchingPeriod={50}
        ListHeaderComponent={
          <>
              <View style={styles.imageContainer}>
              <TouchableOpacity
                style={styles.backButton}
                onPress={() => navigation.goBack()}
              >
                <Ionicons name="arrow-back" size={22} color="#fff" />
              </TouchableOpacity>

             
              <TouchableOpacity
                style={styles.favoriButton}
                onPress={toggleFavori}
                disabled={loadingFavori}
                activeOpacity={0.8}
              >
                <Ionicons
                  name={estFavori ? 'heart' : 'heart-outline'}
                  size={22}
                  color={estFavori ? '#EF4444' : '#fff'}
                />
              </TouchableOpacity>

              <Image
                source={{
                  uri: entreprise.logo || 'https://via.placeholder.com/400x300',
                }}
                style={styles.image}
              />
              <View style={styles.imageOverlay} />
            </View>

            <View style={styles.headerSection}>
              <Text style={styles.nom}>{entreprise.nom}</Text>
              <Text style={styles.categorie}>{entreprise.categorie}</Text>

              <View style={styles.ratingRow}>
                <View style={styles.starsRow}>{renderStars(noteMoyenne, 16)}</View>
                <Text style={styles.ratingText}>({nbAvis} avis)</Text>
              </View>

                            <View style={styles.actionRow}>
                <TouchableOpacity
                  style={styles.actionBtn}
                  onPress={() => Linking.openURL(`tel:${entreprise.telephone}`)}
                >
                  <Ionicons name="call-outline" size={20} color="#2563EB" />
                  <Text style={styles.actionBtnText}>Appeler</Text>
                </TouchableOpacity>

                <TouchableOpacity style={styles.actionBtn} onPress={openItineraire}>
                  <Ionicons name="navigate-outline" size={20} color="#2563EB" />
                  <Text style={styles.actionBtnText}>Itinéraire</Text>
                </TouchableOpacity>

                <TouchableOpacity style={styles.actionBtn} onPress={shareWhatsApp}>
                  <Ionicons name="share-social-outline" size={20} color="#10B981" />
                  <Text style={[styles.actionBtnText, { color: '#10B981' }]}>
                    Partager
                  </Text>
                </TouchableOpacity>

                   
                {mode === 'devis' && (
                  <TouchableOpacity
                    style={styles.actionBtn}
                    onPress={() => { setDevisProduit(null); setModalDevisVisible(true); }} // MODIFIÉ : demande générale, sans produit
                  >
                    <Ionicons name="document-text-outline" size={20} color="#8B5CF6" />
                    <Text style={[styles.actionBtnText, { color: '#8B5CF6' }]}>
                      {/* MODIFIÉ : libellé selon la catégorie */}
                      {config.typeDemande === 'visite' ? 'Visite' : config.typeDemande === 'contact' ? 'Contacter' : 'Devis'}
                    </Text>
                  </TouchableOpacity>
                )}


                <TouchableOpacity
                  style={styles.actionBtn}
                  onPress={() =>
                    ouvrirModalSignalement('entreprise', {
                      id: entreprise.id,
                      resume: `Entreprise : ${entreprise.nom}`,
                    })
                  }
                >
                  <Ionicons name="flag-outline" size={20} color="#DC2626" />
                  <Text style={[styles.actionBtnText, { color: '#DC2626' }]}>
                    Signaler
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.section}>
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Description</Text>
                <Text style={styles.cardText}>
                  {entreprise.description || 'Aucune description fournie.'}
                </Text>
              </View>
            </View>

            <View style={styles.section}>
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Informations</Text>

                <View style={styles.infoRow}>
                  <Ionicons
                    name="location-outline"
                    size={18}
                    color="#6B7280"
                    style={styles.infoIcon}
                  />
                  <View style={styles.infoContent}>
                    <Text style={styles.infoLabel}>Adresse</Text>
                    <Text style={styles.infoValue}>
                      {entreprise.adresse || 'Non renseignée'}
                    </Text>
                  </View>
                </View>

                <View style={styles.infoRow}>
                  <Ionicons
                    name="call-outline"
                    size={18}
                    color="#6B7280"
                    style={styles.infoIcon}
                  />
                  <View style={styles.infoContent}>
                    <Text style={styles.infoLabel}>Téléphone</Text>
                    <Text style={styles.infoValue}>
                      {entreprise.telephone || 'Non renseigné'}
                    </Text>
                  </View>
                </View>

                {entreprise.email ? (
                  <View style={styles.infoRow}>
                    <Ionicons
                      name="mail-outline"
                      size={18}
                      color="#6B7280"
                      style={styles.infoIcon}
                    />
                    <View style={styles.infoContent}>
                      <Text style={styles.infoLabel}>Email</Text>
                      <Text style={styles.infoValue}>{entreprise.email}</Text>
                    </View>
                  </View>
                ) : null}

                {entreprise.siteWeb ? (
                  <TouchableOpacity
                    style={[styles.infoRow, { borderBottomWidth: 0 }]}
                    onPress={() => Linking.openURL(`https://${entreprise.siteWeb}`)}
                  >
                    <Ionicons
                      name="globe-outline"
                      size={18}
                      color="#6B7280"
                      style={styles.infoIcon}
                    />
                    <View style={styles.infoContent}>
                      <Text style={styles.infoLabel}>Site web</Text>
                      <Text style={[styles.infoValue, { color: '#2563EB' }]}>
                        {entreprise.siteWeb}
                      </Text>
                    </View>
                  </TouchableOpacity>
                ) : null}
              </View>
            </View>

            <View style={styles.section}>
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Localisation</Text>

                 <CompanyMapPreview
                  latitude={positionEntreprise(entreprise)?.latitude}     // MODIFIÉ
                  longitude={positionEntreprise(entreprise)?.longitude}   // MODIFIÉ
                  onPress={openItineraire}
                />

                <View style={styles.locationAddressRow}>
                  <Ionicons name="location" size={16} color="#EF4444" />
                  <Text style={styles.locationAddressText} numberOfLines={2}>
                    {entreprise.adresse || 'Adresse non renseignée'}
                  </Text>
                </View>
              </View>
            </View>

           
            {estTransport && (
              <>
                {/* ---------- BOUTON RECHERCHE ---------- */}
                <View style={styles.section}>
                  <View style={styles.card}>
                    <TouchableOpacity
                      style={styles.btnOpenSearch}
                      onPress={ouvrirModaleRecherche}
                      activeOpacity={0.7}
                    >
                      <View style={styles.btnOpenSearchIcon}>
                        <Ionicons name="search" size={18} color="#2563EB" />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.btnOpenSearchTitle}>
                          {rechercheActive
                            ? 'Modifier la recherche'
                            : 'Où allez-vous ?'}
                        </Text>
                        <Text style={styles.btnOpenSearchSubtitle}>
                          {rechercheActive
                            ? `${rechercheDepart || 'Toutes'} → ${
                                rechercheArrivee || 'Toutes'
                              }${
                                rechercheDate
                                  ? ` · ${rechercheDate.toLocaleDateString(
                                      'fr-FR',
                                      {
                                        weekday: 'short',
                                        day: '2-digit',
                                        month: 'short',
                                      }
                                    )}`
                                  : ''
                              }`
                            : 'Trouvez votre trajet en quelques secondes'}
                        </Text>
                      </View>
                      <Ionicons name="chevron-forward" size={18} color="#9CA3AF" />
                    </TouchableOpacity>

                    {rechercheActive && (
                      <View style={styles.searchActiveBanner}>
                        <Ionicons name="search" size={14} color="#2563EB" />
                        <Text style={styles.searchActiveText} numberOfLines={1}>
                          {rechercheDepart || 'Toutes'} →{' '}
                          {rechercheArrivee || 'Toutes'}
                          {rechercheDate
                            ? ` · ${rechercheDate.toLocaleDateString('fr-FR', {
                                weekday: 'short',
                                day: '2-digit',
                                month: 'short',
                              })}`
                            : ''}
                        </Text>
                        <TouchableOpacity
                          style={styles.searchActiveClear}
                          onPress={effacerRechercheTransport}
                        >
                          <Text style={styles.searchActiveClearText}>Effacer</Text>
                        </TouchableOpacity>
                      </View>
                    )}
                  </View>
                </View>

                {/* ---------- RÉSULTATS ---------- */}
                {rechercheActive && (
                  <View style={styles.section}>
                    <View style={styles.card}>
                      <View style={styles.produitsHeader}>
                        <Text style={styles.cardTitle}>Résultats</Text>
                        <Text style={styles.produitsCount}>
                          {resultatsRecherche.length} trajet
                          {resultatsRecherche.length > 1 ? 's' : ''}
                        </Text>
                      </View>

                      {loadingRecherche ? (
                        <ActivityIndicator size="small" color="#2563EB" />
                      ) : resultatsRecherche.length === 0 ? (
                        <Text style={styles.emptyText}>
                          Aucun trajet ne correspond à votre recherche
                        </Text>
                      ) : (
                          resultatsRecherche.map((t) => (
                          <TouchableOpacity
                            key={t.id_trajet}
                            style={styles.itineraireRow}
                            activeOpacity={0.7}
                            onPress={() =>
                              navigation.navigate('Places', {
                                idVehicule: t.id_vehicule,
                                idTrajet: t.id_trajet,
                              })
                            }
                          >
                            <View style={styles.itineraireIcon}>
                              <Ionicons name="bus-outline" size={20} color="#2563EB" />
                            </View>
                            <View style={styles.itineraireInfo}>
                              <Text style={styles.itineraireRoute} numberOfLines={1}>
                                {t.ville_depart} → {t.ville_arrivee}
                              </Text>
                              <View style={styles.itineraireMeta}>
                                <Ionicons
                                  name="calendar-outline"
                                  size={12}
                                  color="#6B7280"
                                />
                                <Text style={styles.itineraireMetaText}>
                                  {t.date_depart
                                    ? `Départ : ${new Date(
                                        t.date_depart
                                      ).toLocaleDateString('fr-FR', {
                                        weekday: 'short',
                                        day: '2-digit',
                                        month: 'short',
                                      })} à ${(t.heure_depart || '00:00').slice(0, 5)}`
                                    : 'Départ : —'}
                                  {t.vehicules?.nom ? ` · ${t.vehicules.nom}` : ''}
                                </Text>
                              </View>
                            </View>
                            <View style={styles.itinerairePriceBlock}>
                              <Text style={styles.itinerairePrice}>
                                {t.vehicules?.prix_place
                                  ? Number(t.vehicules.prix_place).toLocaleString(
                                      'fr-FR'
                                    )
                                  : '—'}{' '}
                                Ar
                              </Text>
                              <Text style={styles.itinerairePriceSub}>par place</Text>
                            </View>
                          </TouchableOpacity>
                        ))
                      )}
                    </View>
                  </View>
                )}

                {/* ---------- ITINÉRAIRES POPULAIRES ---------- */}
                {!rechercheActive && (
                  <View style={styles.section}>
                    <View style={styles.card}>
                      <View style={styles.produitsHeader}>
                        <Text style={styles.cardTitle}>Itinéraires populaires</Text>
                        <Text style={styles.produitsCount}>
                          {trajets.length} trajet{trajets.length > 1 ? 's' : ''}
                        </Text>
                      </View>

                      {loadingTransport ? (
                        <ActivityIndicator size="small" color="#2563EB" />
                      ) : trajets.length === 0 ? (
                        <Text style={styles.emptyText}>
                          Aucun départ programmé pour le moment
                        </Text>
                      ) : (
                          trajets.slice(0, 3).map((t) => (
                          <TouchableOpacity
                            key={t.id_trajet}
                            style={styles.itineraireRow}
                            activeOpacity={0.7}
                            onPress={() =>
                              navigation.navigate('Places', {
                                idVehicule: t.id_vehicule,
                                idTrajet: t.id_trajet,
                              })
                            }
                          >
                            <View style={styles.itineraireIcon}>
                              <Ionicons name="bus-outline" size={20} color="#2563EB" />
                            </View>
                            <View style={styles.itineraireInfo}>
                              <Text style={styles.itineraireRoute} numberOfLines={1}>
                               {t.ville_depart?.trim()} → {t.ville_arrivee?.trim()}
                              </Text>
                              <View style={styles.itineraireMeta}>
                                <Ionicons
                                  name="calendar-outline"
                                  size={12}
                                  color="#6B7280"
                                />
                                <Text style={styles.itineraireMetaText}>
                                  {t.date_depart
                                    ? `Départ : ${new Date(
                                        t.date_depart
                                      ).toLocaleDateString('fr-FR', {
                                        weekday: 'short',
                                        day: '2-digit',
                                        month: 'short',
                                      })} à ${(t.heure_depart || '00:00').slice(0, 5)}`
                                    : 'Départ : —'}
                                </Text>
                              </View>
                            </View>
                            <View style={styles.itinerairePriceBlock}>
  <Text style={styles.itinerairePrice}>
    {t.vehicules?.prix_place
      ? Number(t.vehicules.prix_place).toLocaleString('fr-FR')
      : '—'}{' '}
    Ar
  </Text>
  <View style={styles.itinerairePriceSubRow}>
    <Text style={styles.itinerairePriceSub}>par place</Text>
    <Ionicons name="chevron-forward" size={14} color="#9CA3AF" />
  </View>
</View>
                          </TouchableOpacity>
                        ))
                      )}
                    </View>
                  </View>
                )}

                {/* ---------- NOTRE FLOTTE ---------- */}
                {!rechercheActive && (
                  <View style={styles.section}>
                    <View style={styles.card}>
                      <View style={styles.produitsHeader}>
                        <Text style={styles.cardTitle}>Notre flotte</Text>
                        <Text style={styles.produitsCount}>
                          {vehicules.length} véhicule{vehicules.length > 1 ? 's' : ''}
                        </Text>
                      </View>

                      {loadingTransport ? (
                        <ActivityIndicator size="small" color="#2563EB" />
                      ) : vehicules.length === 0 ? (
                        <Text style={styles.emptyText}>Aucun véhicule disponible</Text>
                      ) : (
                        vehicules.slice(0, 2).map((v) => (
                          <View key={v.id_vehicule} style={styles.vehiculeRow}>
                            {v.photo ? (
                              <Image
                                source={{ uri: v.photo }}
                                style={styles.vehiculeThumb}
                              />
                            ) : (
                              <View
                                style={[
                                  styles.vehiculeThumb,
                                  styles.vehiculeThumbPlaceholder,
                                ]}
                              >
                                <Ionicons name="bus-outline" size={24} color="#9CA3AF" />
                              </View>
                            )}
                            <View style={styles.vehiculeInfo}>
                              <Text style={styles.vehiculeNom} numberOfLines={1}>
                                {v.nom}
                              </Text>
                              <View style={styles.vehiculeMeta}>
                                {v.type ? (
                                  <Text style={styles.vehiculeMetaText}>{v.type}</Text>
                                ) : null}
                                {v.capacite ? (
                                  <View style={styles.vehiculeMetaItem}>
                                    <Ionicons
                                      name="people-outline"
                                      size={12}
                                      color="#6B7280"
                                    />
                                    <Text style={styles.vehiculeMetaText}>
                                      {v.capacite} places
                                    </Text>
                                  </View>
                                ) : null}
                              </View>
                            </View>
                          </View>
                        ))
                      )}

                      <TouchableOpacity
                        style={styles.vehiculeButton}
                        onPress={() =>
                          navigation.navigate('CompanyVehicules', {
                            idEntreprise: entreprise.id,
                          })
                        }
                      >
                        <Ionicons name="bus-outline" size={20} color="#fff" />
                        <Text style={styles.vehiculeButtonText}>
                          Voir tous les véhicules
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                )}
              </>
            )}

            {/* ----- Section produits (non transport) ----- */}
                       {!estTransport && besoinDuree && (
              <View style={styles.section}>
                <View style={styles.card}>
                  <View style={styles.produitsHeader}>
                    <Text style={styles.cardTitle}>
                      {mots.produitPluriel.charAt(0).toUpperCase() +
                        mots.produitPluriel.slice(1)}
                    </Text>
                    <Text style={styles.produitsCount}>
                      {produits.length} type{produits.length > 1 ? 's' : ''}
                    </Text>
                  </View>

                  <View style={styles.dateSelectorBox}>
                    <Text style={styles.dateSelectorTitle}>
                      Quand voulez-vous venir ?
                    </Text>

                    <View style={styles.dateSelectorRow}>
                      <TouchableOpacity
                        style={styles.dateBtn}
                        onPress={() => setShowPickerDebut(true)}
                      >
                        <Ionicons
                          name="calendar-outline"
                          size={16}
                          color="#6B7280"
                        />
                        <Text
                          style={[
                            styles.dateBtnText,
                            !dateDebut && styles.dateBtnPlaceholder,
                          ]}
                          numberOfLines={1}
                        >
                          {dateDebut ? formatDateFr(dateDebut) : 'Arrivée'}
                        </Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.dateBtn}
                        onPress={() => {
                          if (!dateDebut) {
                            Alert.alert(
                              "Choisissez d'abord la date d'arrivée",
                              'Sélectionnez la date de début avant la date de fin.'
                            );
                            return;
                          }
                          setShowPickerFin(true);
                        }}
                      >
                        <Ionicons
                          name="calendar-outline"
                          size={16}
                          color="#6B7280"
                        />
                        <Text
                          style={[
                            styles.dateBtnText,
                            !dateFin && styles.dateBtnPlaceholder,
                          ]}
                          numberOfLines={1}
                        >
                          {dateFin ? formatDateFr(dateFin) : 'Départ'}
                        </Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.searchBtn}
                        onPress={handleRechercher}
                      >
                        <Ionicons name="search" size={18} color="#fff" />
                      </TouchableOpacity>
                    </View>

                    {rechercheFaite && (
                      <TouchableOpacity
                        style={styles.clearSearchBtn}
                        onPress={effacerRecherche}
                      >
                        <Ionicons
                          name="close-circle-outline"
                          size={14}
                          color="#6B7280"
                        />
                        <Text style={styles.clearSearchText}>
                          Effacer les dates et voir tout
                        </Text>
                      </TouchableOpacity>
                    )}

                    {showPickerDebut && (
                      <DateTimePicker
                        value={dateDebut || new Date()}
                        mode="date"
                        display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                        minimumDate={new Date()}
                        onChange={onChangeDateDebut}
                      />
                    )}

                    {showPickerFin && (
                      <DateTimePicker
                        value={dateFin || dateDebut || new Date()}
                        mode="date"
                        display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                        minimumDate={dateDebut || new Date()}
                        onChange={onChangeDateFin}
                      />
                    )}
                  </View>
                </View>
              </View>
            )}
          </>
        }
        ListEmptyComponent={
          estTransport ? null : (
            <View style={styles.produitsStatusBox}>
              {loadingProduits ? (
                <ActivityIndicator size="small" color="#1E3A5F" />
              ) : (
                <Text style={styles.emptyText}>
                  Aucun{mots.produit === 'produit' ? '' : 'e'} {mots.produit}{' '}
                  disponible
                </Text>
              )}
            </View>
          )
        }
        ListFooterComponent={
          <>
            <View style={styles.section}>
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Avis des clients ({nbAvis})</Text>

                {user && (
                  <View style={styles.avisForm}>
                    <View style={styles.avisStarsInput}>
                      {[1, 2, 3, 4, 5].map((s) => (
                        <TouchableOpacity key={s} onPress={() => setNote(s)}>
                          <Ionicons
                            name={s <= note ? 'star' : 'star-outline'}
                            size={26}
                            color={s <= note ? '#f39c12' : '#D1D5DB'}
                          />
                        </TouchableOpacity>
                      ))}
                    </View>
                    <TextInput
                      style={styles.commentInput}
                      placeholder="Partagez votre expérience..."
                      placeholderTextColor="#9CA3AF"
                      value={commentaire}
                      onChangeText={setCommentaire}
                      multiline
                      numberOfLines={2}
                    />
                    <TouchableOpacity
                      style={styles.submitButton}
                      onPress={submitAvis}
                      disabled={submitting}
                    >
                      <Text style={styles.submitButtonText}>
                        {submitting ? 'Envoi...' : 'Envoyer mon avis'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}

                {avisList.length === 0 ? (
                  <Text style={styles.emptyText}>Aucun avis pour le moment</Text>
                ) : (
                                   avisList.map((avis) => (
                    <AvisItem
                      key={avis.id_avis}
                      avis={avis}
                      user={user}
                      onSignaler={(a) =>
                        ouvrirModalSignalement('avis', {
                          id: a.id_avis,
                          resume: `Avis de ${a.nom_utilisateur} : "${a.commentaire.slice(0, 60)}..."`,
                        })
                      }
                    />
                  )) 
                )}
              </View>
            </View>

            <View style={{ height: 30 }} />
          </>
        }
      />

      
      <Modal
        visible={modalVisible}
        transparent
        animationType="slide"
        onRequestClose={fermerModale}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            {produitSelectionne && (
              <>
                <TouchableOpacity style={styles.modalClose} onPress={fermerModale}>
                  <Ionicons name="close" size={20} color="#fff" />
                </TouchableOpacity>

                {produitSelectionne.photos_produit &&
                produitSelectionne.photos_produit.length > 0 ? (
                  <Image
                    source={{ uri: produitSelectionne.photos_produit[0] }}
                    style={styles.modalImage}
                  />
                ) : (
                  <View style={[styles.modalImage, styles.produitThumbPlaceholder]}>
                    <Ionicons name="image-outline" size={40} color="#9CA3AF" />
                  </View>
                )}

                        <ScrollView style={styles.modalBody}>
                  {/* ⭐ Badge promo */}
                  {estEnPromoActive(produitSelectionne) && (
                    <View style={styles.modalPromoBadge}>
                      <Ionicons name="pricetag" size={10} color="#B45309" />
                      <Text style={styles.modalPromoBadgeText}>
                        -
                        {calcReduction(
                          produitSelectionne.prix_produit,
                          produitSelectionne.prix_promo
                        )}
                        %
                      </Text>
                    </View>
                  )}

                  <Text style={styles.modalName}>
                    {produitSelectionne.nom_produit}
                  </Text>

                  {estEnPromoActive(produitSelectionne) ? (
                    <View style={styles.modalPriceRow}>
                      <Text style={styles.modalPriceOld}>
                        {Number(
                          produitSelectionne.prix_produit
                        ).toLocaleString('fr-FR')}{' '}
                        Ar
                      </Text>
                      <Text style={styles.modalPriceNew}>
                        {Number(
                          produitSelectionne.prix_promo
                        ).toLocaleString('fr-FR')}{' '}
                        Ar
                      </Text>
                    </View>
                  ) : (
                    <Text style={styles.modalPrice}>
                      {Number(produitSelectionne.prix_produit).toLocaleString(
                        'fr-FR'
                      )}{' '}
                      Ar
                    </Text>
                  )}

                  <Text style={styles.modalSectionTitle}>DESCRIPTION</Text>
                  <Text style={styles.modalText}>
                    {produitSelectionne.description_pro ||
                      'Aucune description fournie.'}
                  </Text>

                  {/* MODIFIÉ : stock caché pour les catégories qui n'en ont pas (Photographe, Immobilier...) */}
                  {config.afficherStock !== false && (
                    <View style={styles.modalStockRow}>
                      <Text style={styles.modalStockLabel}>Stock</Text>
                      <Text style={styles.modalStockValue}>
                        {produitSelectionne.stock} disponible
                        {produitSelectionne.stock > 1 ? 's' : ''}
                      </Text>
                    </View>
                  )}
                </ScrollView>
                            <View style={styles.modalFooter}>
                  <View style={styles.modalFooterRow}>
                    <TouchableOpacity
                      style={styles.modalShareBtn}
                      onPress={() =>
                        partagerNatif(
                          messageProduit(produitSelectionne, entreprise),
                          'Partager ce produit'
                        )
                      }
                      activeOpacity={0.8}
                    >
                      <Ionicons name="share-social-outline" size={18} color="#374151" />
                    </TouchableOpacity>

                    {/* ⭐ Bouton principal compact */}
                    <TouchableOpacity
                      style={styles.modalPrimaryBtn}
                      onPress={() => handleActionProduit(produitSelectionne)}
                      activeOpacity={0.85}
                    >
                      <Ionicons
                        name={mode === 'devis' ? 'document-text-outline' : besoinDuree ? 'calendar-outline' : 'cart-outline'} // MODIFIÉ
                        size={16}
                        color="#fff"
                      />
                      <Text style={styles.modalPrimaryBtnText}>
                        {mode === 'devis' ? mots.verbeCommande : besoinDuree ? 'Réserver' : 'Ajouter au panier'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
                
              </>
            )}
          </View>
        </View>
      </Modal>

     
      <Modal
        visible={modalRechercheVisible}
        transparent
        animationType="slide"
        onRequestClose={fermerModaleRecherche}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <View style={styles.modalSheetHeader}>
              <Text style={styles.modalSheetTitle}>Rechercher un trajet</Text>
              <TouchableOpacity
                style={styles.modalSheetClose}
                onPress={fermerModaleRecherche}
              >
                <Ionicons name="close" size={18} color="#6B7280" />
              </TouchableOpacity>
            </View>

            <Text style={styles.fieldLabel}>Ville de départ</Text>
            <TouchableOpacity
              style={[styles.fieldBox, rechercheDepart && styles.fieldBoxFilled]}
              onPress={() => setPickerType('depart')}
            >
              <Ionicons name="location-outline" size={16} color="#6B7280" />
              <Text
                style={[styles.fieldText, rechercheDepart && styles.fieldTextFilled]}
              >
                {rechercheDepart || "D'où partez-vous ?"}
              </Text>
              <Ionicons name="chevron-forward" size={16} color="#9CA3AF" />
            </TouchableOpacity>

            <Text style={styles.fieldLabel}>Ville d'arrivée</Text>
            <TouchableOpacity
              style={[styles.fieldBox, rechercheArrivee && styles.fieldBoxFilled]}
              onPress={() => setPickerType('arrivee')}
            >
              <Ionicons name="flag-outline" size={16} color="#6B7280" />
              <Text
                style={[styles.fieldText, rechercheArrivee && styles.fieldTextFilled]}
              >
                {rechercheArrivee || 'Où allez-vous ?'}
              </Text>
              <Ionicons name="chevron-forward" size={16} color="#9CA3AF" />
            </TouchableOpacity>

            <Text style={styles.fieldLabel}>Date de départ</Text>
            <TouchableOpacity
              style={[styles.fieldBox, rechercheDate && styles.fieldBoxFilled]}
              onPress={() => setPickerType('date')}
            >
              <Ionicons name="calendar-outline" size={16} color="#6B7280" />
              <Text
                style={[styles.fieldText, rechercheDate && styles.fieldTextFilled]}
              >
                {rechercheDate
                  ? rechercheDate.toLocaleDateString('fr-FR', {
                      weekday: 'short',
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })
                  : 'Toutes les dates'}
              </Text>
              <Ionicons name="chevron-forward" size={16} color="#9CA3AF" />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.btnSearch}
              onPress={handleRechercheTransport}
            >
              <Ionicons name="search" size={18} color="#fff" />
              <Text style={styles.btnSearchText}>Rechercher</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

    
      {pickerType === 'date' && (
        <DateTimePicker
          value={rechercheDate || new Date()}
          mode="date"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          minimumDate={new Date()}
          onChange={(event, selectedDate) => {
            if (Platform.OS === 'android') setPickerType(null);
            if (event.type === 'dismissed') return;
            if (selectedDate) setRechercheDate(selectedDate);
          }}
        />
      )}

   
      <Modal
        visible={pickerType === 'depart' || pickerType === 'arrivee'}
        transparent
        animationType="fade"
        onRequestClose={() => setPickerType(null)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setPickerType(null)}
        >
          <View style={styles.modalSheet}>
            <View style={styles.modalSheetHeader}>
              <Text style={styles.modalSheetTitle}>
                {pickerType === 'depart'
                  ? 'Choisir la ville de départ'
                  : "Choisir la ville d'arrivée"}
              </Text>
              <TouchableOpacity
                style={styles.modalSheetClose}
                onPress={() => setPickerType(null)}
              >
                <Ionicons name="close" size={18} color="#6B7280" />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 320 }}>
                            {(pickerType === 'depart' ? villesDepart : villesArriveeDispo).map(
                (v) => {
                  const selected =
                    pickerType === 'depart'
                      ? rechercheDepart === v
                      : rechercheArrivee === v;
                  return (
                    <TouchableOpacity
                      key={v}
                      style={styles.villeItem}
                      onPress={() => {
                        if (pickerType === 'depart') {
                          setRechercheDepart(v);
                        
                          const arriveesPossibles = new Set(
                            trajets
                              .filter((t) => t.ville_depart?.trim() === v)
                              .map((t) => t.ville_arrivee?.trim())
                          );
                          if (
                            rechercheArrivee &&
                            !arriveesPossibles.has(rechercheArrivee)
                          ) {
                            setRechercheArrivee(null);
                          }
                        } else {
                          setRechercheArrivee(v);
                        }
                        setPickerType(null);
                      }}
                    >
                      <Ionicons
                        name={selected ? 'radio-button-on' : 'radio-button-off'}
                        size={18}
                        color={selected ? '#2563EB' : '#9CA3AF'}
                      />
                      <Text
                        style={[
                          styles.villeItemText,
                          selected && { color: '#2563EB', fontWeight: '700' },
                        ]}
                      >
                        {v}
                      </Text>
                    </TouchableOpacity>
                  );
                }
              )}

             {(pickerType === 'depart' ? villesDepart : villesArriveeDispo)
                .length === 0 && (
                <Text style={styles.emptyText}>Aucune ville disponible</Text>
              )}
            </ScrollView>
          </View>
               </TouchableOpacity>
      </Modal>
            {/*  MODALE DEMANDE DE SERVICE */}
      <Modal
        visible={modalDevisVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setModalDevisVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <View style={styles.modalSheetHeader}>
              <Text style={styles.modalSheetTitle}>{mots.verbeCommande}</Text>
              <TouchableOpacity
                style={styles.modalSheetClose}
                onPress={() => setModalDevisVisible(false)}
              >
                <Ionicons name="close" size={18} color="#6B7280" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={styles.fieldLabel}>Que souhaitez-vous ? *</Text>
              <TextInput
                style={[styles.signalementInput, { minHeight: 100 }]}
                placeholder="Décrivez votre besoin..."
                placeholderTextColor="#9CA3AF"
                multiline
                numberOfLines={5}
                value={devisDescription}
                onChangeText={setDevisDescription}
                maxLength={500}
              />

              <Text style={styles.fieldLabel}>Budget maximum (Ar)</Text>
              <TextInput
                style={styles.fieldInputSimple}
                placeholder="Ex: 200000"
                placeholderTextColor="#9CA3AF"
                keyboardType="numeric"
                value={devisBudget}
                onChangeText={setDevisBudget}
              />

              <Text style={styles.fieldLabel}>Date souhaitée</Text>
              <TouchableOpacity
                style={styles.fieldBox}
                onPress={() => setShowDateDevis(true)}
              >
                <Ionicons name="calendar-outline" size={16} color="#6B7280" />
                <Text
                  style={[styles.fieldText, devisDate && styles.fieldTextFilled]}
                >
                  {devisDate
                    ? devisDate.toLocaleDateString('fr-FR')
                    : 'Choisir une date'}
                </Text>
              </TouchableOpacity>

              {showDateDevis && (
                <DateTimePicker
                  value={devisDate || new Date()}
                  mode="date"
                  display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                  minimumDate={new Date()}
                  onChange={(event, selectedDate) => {
                    if (Platform.OS === 'android') setShowDateDevis(false);
                    if (event.type === 'dismissed') return;
                    if (selectedDate) setDevisDate(selectedDate);
                  }}
                />
              )}

              <Text style={styles.fieldLabel}>Téléphone</Text>
              <TextInput
                style={styles.fieldInputSimple}
                placeholder="034 00 000 00"
                placeholderTextColor="#9CA3AF"
                keyboardType="phone-pad"
                value={devisTelephone}
                onChangeText={setDevisTelephone}
                maxLength={13}
              />

              <TouchableOpacity
                style={[styles.btnSearch, submittingDevis && { opacity: 0.6 }]}
                onPress={envoyerDemandeDevis}
                disabled={submittingDevis}
              >
                {submittingDevis ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <>
                    <Ionicons name="send" size={18} color="#fff" />
                    <Text style={styles.btnSearchText}>Envoyer</Text>
                  </>
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>


      {/*  MODALE SIGNALEMENT */}
      <Modal
        visible={modalSignalementVisible}
        transparent
        animationType="slide"
        onRequestClose={fermerModalSignalement}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <View style={styles.modalSheetHeader}>
              <Text style={styles.modalSheetTitle}>Signaler</Text>
              <TouchableOpacity
                style={styles.modalSheetClose}
                onPress={fermerModalSignalement}
              >
                <Ionicons name="close" size={18} color="#6B7280" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {/* Résumé de la cible */}
              {signalementCible?.resume && (
                <View style={styles.signalementResume}>
                  <Ionicons name="document-text-outline" size={14} color="#6B7280" />
                  <Text style={styles.signalementResumeText} numberOfLines={3}>
                    {signalementCible.resume}
                  </Text>
                </View>
              )}

              <Text style={styles.fieldLabel}>Pourquoi signalez-vous ce contenu ?</Text>

              {RAISONS_SIGNALEMENT.map((r) => (
                <TouchableOpacity
                  key={r.key}
                  style={styles.raisonItem}
                  onPress={() => setRaisonSignalement(r.key)}
                  activeOpacity={0.7}
                >
                  <Ionicons
                    name={
                      raisonSignalement === r.key
                        ? 'radio-button-on'
                        : 'radio-button-off'
                    }
                    size={20}
                    color={raisonSignalement === r.key ? '#2563EB' : '#9CA3AF'}
                  />
                  <Text
                    style={[
                      styles.raisonText,
                      raisonSignalement === r.key && styles.raisonTextActive,
                    ]}
                  >
                    {r.label}
                  </Text>
                </TouchableOpacity>
              ))}

              <Text style={[styles.fieldLabel, { marginTop: 20 }]}>
                Détails (optionnel)
              </Text>
              <TextInput
                style={styles.signalementInput}
                placeholder="Précisez votre signalement..."
                placeholderTextColor="#9CA3AF"
                multiline
                numberOfLines={3}
                value={commentaireSignalement}
                onChangeText={setCommentaireSignalement}
                maxLength={300}
              />

              <TouchableOpacity
                style={[
                  styles.btnSearch,
                  submittingSignalement && { opacity: 0.6 },
                ]}
                onPress={envoyerSignalement}
                disabled={submittingSignalement}
              >
                {submittingSignalement ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <>
                    <Ionicons name="flag" size={18} color="#fff" />
                    <Text style={styles.btnSearchText}>Envoyer le signalement</Text>
                  </>
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}


const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F6FA' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  errorText: { fontSize: 16, color: '#DC2626' },

  // ---------- COUVERTURE ----------
  imageContainer: { position: 'relative', height: 240 },
  image: { width: '100%', height: '100%', resizeMode: 'cover' },
  imageOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.2)',
  },
  backButton: {
    position: 'absolute',
    top: 16,
    left: 16,
    zIndex: 10,
    backgroundColor: 'rgba(0,0,0,0.5)',
    borderRadius: 20,
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },


  favoriButton: {
    position: 'absolute',
    top: 16,
    right: 16,
    zIndex: 10,
    backgroundColor: 'rgba(0,0,0,0.5)',
    borderRadius: 20,
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  }, 

  // ---------- EN-TÊTE ----------
  headerSection: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 4,
  },
  nom: { fontSize: 24, fontWeight: 'bold', color: '#111827' },
  categorie: { fontSize: 15, color: '#6B7280', marginTop: 2 },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
  },
  starsRow: { flexDirection: 'row', marginRight: 8 },
  ratingText: { fontSize: 13, color: '#6B7280' },

  actionRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    backgroundColor: '#fff',
    borderRadius: 12,
    paddingVertical: 12,
    marginTop: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 1,
  },
  actionBtn: { alignItems: 'center', gap: 4 },
   actionBtnText: { fontSize: 11, color: '#374151', fontWeight: '600' },

  // ---------- SECTIONS ----------
  section: { paddingHorizontal: 16, paddingTop: 16 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 12,
    letterSpacing: -0.2,
  },
  cardText: { fontSize: 14, lineHeight: 22, color: '#4B5563' },

  // ---------- INFORMATIONS ----------
  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
    gap: 12,
  },
  infoIcon: { marginTop: 2 },
  infoContent: { flex: 1 },
  infoLabel: {
    fontSize: 12,
    color: '#9CA3AF',
    marginBottom: 2,
  },
  infoValue: {
    fontSize: 14,
    fontWeight: '500',
    color: '#111827',
  },

  // ---------- PRODUITS ----------
  produitsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  produitsCount: { fontSize: 12, color: '#9CA3AF' },

  produitCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 12,
    marginHorizontal: 16,
    marginTop: 12,
    gap: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  produitsStatusBox: {
    paddingHorizontal: 32,
    paddingTop: 12,
  },
  produitThumb: {
    width: 60,
    height: 60,
    borderRadius: 10,
    backgroundColor: '#F3F4F6',
  },
  produitThumbPlaceholder: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  produitInfo: { flex: 1 },
  produitName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 2,
  },
  produitDetails: { fontSize: 12, color: '#6B7280' },
  produitPriceBlock: { alignItems: 'flex-end' },
  produitPrice: {
    fontSize: 15,
    fontWeight: '700',
    color: '#111827',
  },
  produitPriceSub: {
    fontSize: 10,
    color: '#9CA3AF',
    marginTop: 2,
  },

  emptyText: {
    fontSize: 13,
    color: '#9CA3AF',
    fontStyle: 'italic',
    paddingVertical: 8,
  },

  // ---------- AVIS ----------
  avisForm: {
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
    marginBottom: 12,
  },
  avisStarsInput: {
    flexDirection: 'row',
    gap: 4,
    marginBottom: 10,
  },
  commentInput: {
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#111827',
    minHeight: 60,
    textAlignVertical: 'top',
    marginBottom: 10,
  },
  submitButton: {
    backgroundColor: '#2563EB',
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  submitButtonText: { color: '#fff', fontWeight: '600', fontSize: 14 },

  avisItem: {
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  avisHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  avisAuthorRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  avisAvatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#1E3A5F',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avisAvatarText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  avisNom: { fontSize: 14, fontWeight: '600', color: '#111827' },
  avisStars: { flexDirection: 'row' },
  avisCommentaire: {
    fontSize: 14,
    color: '#4B5563',
    lineHeight: 20,
    marginBottom: 4,
  },
  avisDate: { fontSize: 11, color: '#9CA3AF' },

  // ---------- TRANSPORT ----------
  vehiculeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#2563EB',
    borderRadius: 12,
    paddingVertical: 14,
    gap: 10,
  },
  vehiculeButtonText: { color: '#fff', fontWeight: 'bold', fontSize: 15 },

  // ---------- MODALE PRODUIT ----------
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '90%',
    overflow: 'hidden',
  },
  modalClose: {
    position: 'absolute',
    top: 14,
    right: 14,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 5,
  },
   modalImage: {
    width: '100%',
    height: 180,
    backgroundColor: '#F3F4F6',
  },
  modalBody: { padding: 20, maxHeight: 280 },
  modalName: {
    fontSize: 22,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 4,
  },
    modalPromoBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    marginBottom: 8,
  },
  modalPromoBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#B45309',
  },
  modalPriceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 10,
    marginBottom: 16,
  },
  modalPriceOld: {
    fontSize: 14,
    color: '#9CA3AF',
    textDecorationLine: 'line-through',
  },
  modalPriceNew: {
    fontSize: 24,
    fontWeight: '800',
    color: '#B45309',
  },
    modalPrice: {
    fontSize: 20,
    fontWeight: '800',
    color: '#1E3A5F',
    marginBottom: 16,
  },

  modalSectionTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: '#9CA3AF',
    letterSpacing: 1,
    marginBottom: 6,
    marginTop: 8,
  },
  modalText: { fontSize: 14, lineHeight: 22, color: '#374151' },
   
  // ⭐ Stock discret
  modalStockRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: 4,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
    marginTop: 16,
  },
  modalStockLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#6B7280',
  },
  modalStockValue: {
    fontSize: 13,
    fontWeight: '700',
    color: '#111827',
  },

  // ⭐ Footer compact
   modalFooter: {
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 18,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
    backgroundColor: '#fff',
  },
   modalFooterRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'stretch',
  },

  modalShareBtn: {
    width: 42,
    height: 42,
    justifyContent: 'center',
    alignItems: 'center',
  },

  modalPrimaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#2563EB',
    borderRadius: 10,
    paddingVertical: 12,
    shadowColor: '#2563EB',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 2,
  },
  modalPrimaryBtnText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  // ---------- LOCALISATION ----------
  locationCard: {
    borderRadius: 12,
    overflow: 'hidden',
    height: 150,
    position: 'relative',
    backgroundColor: '#DBEAFE',
  },
  locationMap: {
    ...StyleSheet.absoluteFillObject,
  },
  locationOverlay: {
    position: 'absolute',
    bottom: 10,
    right: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(0,0,0,0.65)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
  },
  locationOverlayText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  locationAddressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  locationAddressText: {
    flex: 1,
    fontSize: 13,
    color: '#4B5563',
    lineHeight: 18,
  },

  // ---------- SÉLECTEUR DE DATES ----------
  dateSelectorBox: {
    backgroundColor: '#F9FAFB',
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  dateSelectorTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
  },
  dateSelectorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dateBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 10,
  },
  dateBtnText: {
    fontSize: 13,
    color: '#111827',
    flex: 1,
  },
  dateBtnPlaceholder: {
    color: '#9CA3AF',
  },
  searchBtn: {
    width: 42,
    height: 42,
    borderRadius: 10,
    backgroundColor: '#2563EB',
    justifyContent: 'center',
    alignItems: 'center',
  },
  clearSearchBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'center',
    marginTop: 10,
    paddingVertical: 4,
  },
  clearSearchText: {
    fontSize: 12,
    color: '#6B7280',
    textDecorationLine: 'underline',
  },
  produitRowComplet: {
    opacity: 0.6,
  },
   // ⭐ PROMO côté client
  produitNomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  badgePromo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 6,
  },
  badgePromoText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#B45309',
  },
  produitPriceOld: {
    fontSize: 11,
    color: '#9CA3AF',
    textDecorationLine: 'line-through',
    textAlign: 'right',
  },
  produitPricePromo: {
    fontSize: 15,
    fontWeight: '800',
    color: '#B45309',
  },

  // ⭐ MODIF : ---------- TRANSPORT : ITINÉRAIRES ----------
  itineraireRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
    gap: 12,
  },
  itineraireIcon: {
    width: 42,
    height: 42,
    borderRadius: 10,
    backgroundColor: '#EFF6FF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  itineraireInfo: { flex: 1 },
  itineraireRoute: {
    fontSize: 14,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 3,
  },
  itineraireMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  itineraireMetaText: {
    fontSize: 12,
    color: '#6B7280',
  },
  itinerairePriceBlock: { alignItems: 'flex-end' },
  itinerairePrice: {
    fontSize: 15,
    fontWeight: '800',
    color: '#1E3A5F',
  },
  itinerairePriceSub: {
    fontSize: 10,
    color: '#9CA3AF',
   
  },

  // ⭐ MODIF : ---------- TRANSPORT : FLOTTE ----------
  vehiculeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
    gap: 12,
  },
  vehiculeThumb: {
    width: 56,
    height: 56,
    borderRadius: 10,
    backgroundColor: '#F3F4F6',
  },
  vehiculeThumbPlaceholder: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  vehiculeInfo: { flex: 1 },
  vehiculeNom: {
    fontSize: 15,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 3,
  },
  vehiculeMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  vehiculeMetaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  vehiculeMetaText: {
    fontSize: 12,
    color: '#6B7280',
  },

  btnOpenSearch: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 14,
  },
  btnOpenSearchIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#EFF6FF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  btnOpenSearchTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#111827',
  },
  btnOpenSearchSubtitle: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 2,
  },

  // ⭐ MODIF : ---------- BANDEAU RECHERCHE ACTIVE ----------
  searchActiveBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginTop: 12,
  },
  searchActiveText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '500',
    color: '#1E3A5F',
  },
  searchActiveClear: {
    backgroundColor: '#fff',
    borderRadius: 8,
    paddingVertical: 5,
    paddingHorizontal: 10,
  },
  searchActiveClearText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#2563EB',
  },

  // ⭐ MODIF : ---------- MODALE RECHERCHE ----------
  modalSheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 24,
    maxHeight: '90%',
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

  // ⭐ MODIF : ---------- CHAMPS ----------
  fieldLabel: {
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
  fieldBoxFilled: {
    backgroundColor: '#fff',
    borderColor: '#D1D5DB',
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

  // ⭐ MODIF : ---------- BOUTON RECHERCHER ----------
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


  villeItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 4,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  villeItemText: {
    fontSize: 15,
    color: '#111827',
  },
  itinerairePriceSubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },

  // ⭐ SIGNALEMENTS
  avisRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  avisSignalerBtn: {
    padding: 4,
  },
  signalementResume: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 10,
    padding: 12,
    marginBottom: 16,
  },
  signalementResumeText: {
    flex: 1,
    fontSize: 13,
    color: '#374151',
    fontStyle: 'italic',
  },
  raisonItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  raisonText: {
    fontSize: 14,
    color: '#374151',
  },
  raisonTextActive: {
    color: '#2563EB',
    fontWeight: '600',
  },
  signalementInput: {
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

     fieldInputSimple: {
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    color: '#111827',
  },
  
  modalFooterRow: {
    flexDirection: 'row',
    gap: 10,
  },
 
});