import React, { useCallback, useState, useRef } from 'react';
import { View, Text, Image, TouchableOpacity, StyleSheet, Alert, FlatList, Dimensions,ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

const { width } = Dimensions.get('window');
const IMAGE_WIDTH = width - 32; // Largeur de l'écran moins les marges

function estEnPromoActive(produit) {
  if (produit.prix_promo == null || !produit.date_debut_promo || !produit.date_fin_promo) return false;
  const maintenant = Date.now();
  const debut = new Date(produit.date_debut_promo).getTime();
  const fin = new Date(produit.date_fin_promo).getTime();
  if (!Number.isFinite(debut) || !Number.isFinite(fin)) return false;
  return debut <= maintenant && maintenant <= fin;
}

function calcReduction(prixNormal, prixPromo) {
  if (!prixNormal || !prixPromo) return 0;
  return Math.round((1 - prixPromo / prixNormal) * 100);
}

export default function ProductItem({ produit, estComplet, motsProduit, onOpen, mode }) {
  const enPromo = estEnPromoActive(produit);
  const reduction = enPromo ? calcReduction(produit.prix_produit, produit.prix_promo) : 0;
  const estService = mode === 'devis' || mode === 'rendez_vous';

  const [activeIndex, setActiveIndex] = useState(0);
  const flatListRef = useRef(null);

  const handlePress = useCallback(() => {
    if (estComplet) {
      Alert.alert('Non disponible', `"${produit.nom_produit}" est complet à ces dates.`);
      return;
    }
    onOpen(produit);
  }, [estComplet, produit, onOpen]);

  const onScroll = (event) => {
    const slideIndex = Math.round(event.nativeEvent.contentOffset.x / IMAGE_WIDTH);
    setActiveIndex(slideIndex);
  };

   if (estService) {
    const photos = produit.photos_produit || [];

    return (
      // ⭐ On utilise une View au lieu d'un TouchableOpacity pour ne pas bloquer le swipe
      <View style={styles.serviceCard}>
        
        {/* CARROUSEL D'IMAGES */}
        {photos.length > 0 ? (
          <View style={{ height: 220, width: '100%' }}>
            <ScrollView
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              onMomentumScrollEnd={(event) => {
                const index = Math.round(event.nativeEvent.contentOffset.x / width);
                setActiveIndex(index);
              }}
              scrollEventThrottle={16}
            >
              {photos.map((photo, index) => (
                <Image
                  key={index}
                  source={{ uri: photo }}
                  style={{ width: width - 32, height: 220 }} // Largeur de la carte
                  resizeMode="cover"
                />
              ))}
            </ScrollView>
            {photos.length > 1 && (
              <View style={styles.dotsContainer}>
                {photos.map((_, index) => (
                  <View
                    key={index}
                    style={[styles.dot, activeIndex === index && styles.dotActive]}
                  />
                ))}
              </View>
            )}
          </View>
        ) : (
          <View style={[styles.serviceImage, styles.placeholder]}>
            <Ionicons name="image-outline" size={40} color="#D1D5DB" />
          </View>
        )}

     
        <TouchableOpacity onPress={handlePress} activeOpacity={0.8}>
          <View style={styles.serviceInfo}>
            <Text style={styles.serviceName} numberOfLines={1}>{produit.nom_produit}</Text>
            <Text style={styles.servicePrice}>À partir de {Number(produit.prix_produit).toLocaleString('fr-FR')} Ar</Text>
          </View>
        </TouchableOpacity>
        
      </View>
    );
  }
  return (
    <TouchableOpacity
      style={[styles.produitCard, estComplet && styles.produitRowComplet]}
      onPress={handlePress}
      activeOpacity={estComplet ? 1 : 0.7}
    >
      {produit.photos_produit && produit.photos_produit.length > 0 ? (
        <Image source={{ uri: produit.photos_produit[0] }} style={[styles.produitThumb, estComplet && { opacity: 0.4 }]} />
      ) : (
        <View style={[styles.produitThumb, styles.placeholder, estComplet && { opacity: 0.4 }]}>
          <Ionicons name="image-outline" size={24} color="#9CA3AF" />
        </View>
      )}

      <View style={styles.produitInfo}>
        <View style={styles.produitNomRow}>
          <Text style={[styles.produitName, estComplet && { color: '#9CA3AF' }]} numberOfLines={1}>{produit.nom_produit}</Text>
          {enPromo && !estComplet && (
            <View style={styles.badgePromo}>
              <Ionicons name="pricetag" size={9} color="#B45309" />
              <Text style={styles.badgePromoText}>-{reduction}%</Text>
            </View>
          )}
        </View>
        <Text style={styles.produitDetails} numberOfLines={1}>
          {estComplet ? ' Complet à ces dates' : enPromo ? `Jusqu'au ${new Date(produit.date_fin_promo).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' })}` : produit.description_pro || `${motsProduit} disponible`}
        </Text>
      </View>

      <View style={styles.produitPriceBlock}>
        {enPromo && !estComplet ? (
          <>
            <Text style={styles.produitPriceOld}>{Number(produit.prix_produit).toLocaleString('fr-FR')} Ar</Text>
            <Text style={styles.produitPricePromo}>{Number(produit.prix_promo).toLocaleString('fr-FR')} Ar</Text>
          </>
        ) : (
          <>
            <Text style={[styles.produitPrice, estComplet && { color: '#9CA3AF' }]}>{Number(produit.prix_produit).toLocaleString('fr-FR')} Ar</Text>
            <Text style={styles.produitPriceSub}>par unité</Text>
          </>
        )}
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  // Styles pour les produits classiques
  produitCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: 14, padding: 12, marginHorizontal: 16, marginTop: 12, gap: 12, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.04, shadowRadius: 4, elevation: 1 },
  produitThumb: { width: 60, height: 60, borderRadius: 10, backgroundColor: '#F3F4F6' },
  placeholder: { justifyContent: 'center', alignItems: 'center' },
  produitInfo: { flex: 1 },
  produitNomRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  produitName: { fontSize: 15, fontWeight: '600', color: '#111827', marginBottom: 2 },
  produitDetails: { fontSize: 12, color: '#6B7280' },
  produitPriceBlock: { alignItems: 'flex-end' },
  produitPrice: { fontSize: 15, fontWeight: '700', color: '#111827' },
  produitPriceSub: { fontSize: 10, color: '#9CA3AF', marginTop: 2 },
  badgePromo: { flexDirection: 'row', alignItems: 'center', gap: 2, backgroundColor: '#FEF3C7', paddingHorizontal: 5, paddingVertical: 1, borderRadius: 6 },
  badgePromoText: { fontSize: 10, fontWeight: '800', color: '#B45309' },
  produitPriceOld: { fontSize: 11, color: '#9CA3AF', textDecorationLine: 'line-through', textAlign: 'right' },
  produitPricePromo: { fontSize: 15, fontWeight: '800', color: '#B45309' },
  produitRowComplet: { opacity: 0.6 },

  // ⭐ Styles pour les services (Galerie)
  serviceCard: { backgroundColor: '#fff', marginHorizontal: 16, marginTop: 16, borderRadius: 16, overflow: 'hidden', shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.08, shadowRadius: 10, elevation: 3 },
  serviceImage: { width: '100%', height: 220, backgroundColor: '#F3F4F6' },
  serviceInfo: { padding: 16 },
  serviceName: { fontSize: 18, fontWeight: '700', color: '#111827', marginBottom: 4 },
  servicePrice: { fontSize: 16, fontWeight: '600', color: '#2563EB' },
  
  // ⭐ Styles pour les points de pagination
  dotsContainer: {
    position: 'absolute',
    bottom: 10,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(255,255,255,0.5)',
  },
  dotActive: {
    backgroundColor: '#fff',
    width: 20,
  },
});