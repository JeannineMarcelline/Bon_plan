import {
  createContext,
  useState,
  useContext,
  useEffect,
  useRef,
  useCallback,
  useMemo,
} from 'react';
import { Alert } from 'react-native';
import { supabase } from '../lib/supabase';
import { useAuth } from './AuthContext';

function estEnPromoActive(produit) {
  if (produit.prix_promo == null) return false;
  if (!produit.date_debut_promo || !produit.date_fin_promo) return false;

  const maintenant = Date.now();
  const debut = new Date(produit.date_debut_promo).getTime();
  const fin = new Date(produit.date_fin_promo).getTime();

  if (!Number.isFinite(debut) || !Number.isFinite(fin)) return false;

  return debut <= maintenant && maintenant <= fin;
}

const COLONNES_PRODUIT = `
  id,
  nom_produit,
  description_pro,
  prix_produit,
  prix_promo,
  date_debut_promo,
  date_fin_promo,
  stock,
  photos_produit,
  id_entreprise
`;

const CartContext = createContext();

export const CartProvider = ({ children }) => {
  const { user } = useAuth();
  const userId = user?.id ?? null; // on dépend de l'id, pas de l'objet user

  const [cart, setCartState] = useState([]);
  const [loading, setLoading] = useState(false);
  const [idEntreprise, setIdEntrepriseState] = useState(null);
  const [idPanier, setIdPanierState] = useState(null);

  // Refs = toujours la valeur la plus récente (évite les valeurs périmées)
  const cartRef = useRef([]);
  const idEntrepriseRef = useRef(null);
  const idPanierRef = useRef(null);
  const versionRef = useRef(0); // sert à ignorer un loadCart devenu obsolète
  const fileAjoutRef = useRef(Promise.resolve()); // ajouts traités un par un
  const enCoursRef = useRef(new Set()); // anti double-clic par produit

  const setCart = useCallback((next) => {
    cartRef.current = next;
    versionRef.current += 1;
    setCartState(next);
  }, []);
  const setIdEntreprise = useCallback((v) => {
    idEntrepriseRef.current = v;
    setIdEntrepriseState(v);
  }, []);
  const setIdPanier = useCallback((v) => {
    idPanierRef.current = v;
    setIdPanierState(v);
  }, []);

  const resetLocal = useCallback(() => {
    setCart([]);
    setIdEntreprise(null);
    setIdPanier(null);
  }, [setCart, setIdEntreprise, setIdPanier]);

  const lignesVersItems = (lignes) =>
    (lignes || [])
      .filter((l) => l.produits)
      .map((ligne) => ({
        ...ligne.produits,
        quantite: ligne.quantite,
        id_lignepan: ligne.id_lignepan,
        prix_applique: ligne.prix_applique ?? ligne.produits?.prix_produit,
      }));

  // ---------- Chargement du panier ----------
  const loadCart = useCallback(async () => {
    if (!userId) {
      resetLocal();
      return;
    }

    const versionDepart = versionRef.current;
    setLoading(true);
    try {
      let panierData = null;
      let lignes = [];

      // 1 seule requête (panier + lignes + produits)
      const { data, error } = await supabase
        .from('panier')
        .select(
          `id_panier, id_entreprise,
           ligne_panier ( id_lignepan, quantite, prix_applique, produits ( ${COLONNES_PRODUIT} ) )`
        )
        .eq('id_client', userId)
        .maybeSingle();

      if (!error) {
        panierData = data;
        lignes = data?.ligne_panier || [];
      } else {
        // Secours : méthode en 2 requêtes (ancienne méthode)
        const { data: p, error: pErr } = await supabase
          .from('panier')
          .select('id_panier, id_entreprise')
          .eq('id_client', userId)
          .maybeSingle();
        if (pErr) throw pErr;
        panierData = p;
        if (p) {
          const { data: l, error: lErr } = await supabase
            .from('ligne_panier')
            .select(
              `id_lignepan, quantite, prix_applique, produits ( ${COLONNES_PRODUIT} )`
            )
            .eq('id_panier', p.id_panier);
          if (lErr) throw lErr;
          lignes = l || [];
        }
      }

      // Si le panier a été modifié localement pendant le chargement, on ignore ce résultat
      if (versionRef.current !== versionDepart) return;

      if (!panierData) {
        resetLocal();
        return;
      }

      setCart(lignesVersItems(lignes));
      setIdEntreprise(panierData.id_entreprise);
      setIdPanier(panierData.id_panier);
    } catch (error) {
      console.error('Erreur chargement panier:', error);
    } finally {
      setLoading(false);
    }
  }, [userId, resetLocal, setCart, setIdEntreprise, setIdPanier]);

  const supprimerPanierEnBase = async (panierId) => {
    const { error: e1 } = await supabase
      .from('ligne_panier')
      .delete()
      .eq('id_panier', panierId);
    if (e1) throw e1;
    const { error: e2 } = await supabase
      .from('panier')
      .delete()
      .eq('id_panier', panierId);
    if (e2) throw e2;
  };

  // ---------- Ajout au panier (instantané pour l'utilisateur) ----------
  const ajouterInterne = useCallback(
    async (produit, quantite, repartDeZero = false) => {
      const cartAvant = cartRef.current;
      const idPanierAvant = idPanierRef.current;
      const idEntAvant = idEntrepriseRef.current;

      const annuler = () => {
        setCart(cartAvant);
        setIdPanier(idPanierAvant);
        setIdEntreprise(idEntAvant);
      };

      try {
        const etatLocalFiable = !repartDeZero && !!idPanierRef.current;
        let panierId = repartDeZero ? null : idPanierRef.current;
        let entId = repartDeZero ? null : idEntrepriseRef.current;

        // État local inconnu -> on regarde en base (1 requête)
        if (!panierId && !repartDeZero) {
          const { data: p, error } = await supabase
            .from('panier')
            .select('id_panier, id_entreprise')
            .eq('id_client', userId)
            .maybeSingle();
          if (error) throw error;
          if (p) {
            panierId = p.id_panier;
            entId = p.id_entreprise;
          }
        }

        // Panier d'une autre entreprise
        if (panierId && entId && entId !== produit.id_entreprise) {
          Alert.alert(
            'Panier différent',
            "Votre panier contient déjà des produits d'une autre entreprise. Voulez-vous le vider pour ajouter ce produit ?",
            [
              { text: 'Annuler', style: 'cancel' },
              {
                text: 'Vider et ajouter',
                onPress: async () => {
                  try {
                    await supprimerPanierEnBase(panierId);
                    resetLocal();
                    await ajouterInterne(produit, quantite, true);
                  } catch (e) {
                    console.error('Erreur vidage panier:', e);
                    Alert.alert('Erreur', 'Impossible de vider le panier');
                  }
                },
              },
            ]
          );
          return;
        }

        // Ligne existante ? (locale si fiable, sinon en base)
        let existing = null;
        if (etatLocalFiable) {
          const loc = cartRef.current.find((i) => i.id === produit.id);
          if (loc) existing = { id_lignepan: loc.id_lignepan, quantite: loc.quantite };
        } else if (panierId) {
          const { data: ex, error: exErr } = await supabase
            .from('ligne_panier')
            .select('id_lignepan, quantite')
            .eq('id_panier', panierId)
            .eq('id_produit', produit.id)
            .maybeSingle();
          if (exErr) throw exErr;
          existing = ex;
        }

        const prixApplique = estEnPromoActive(produit)
          ? produit.prix_promo
          : produit.prix_produit;

        // ----- Mise à jour IMMÉDIATE de l'écran -----
        const baseCart = repartDeZero ? [] : cartRef.current;
        let nouveauCart;
        if (existing) {
          const nouvelleQuantite = existing.quantite + quantite;
          const trouve = baseCart.some((i) => i.id === produit.id);
          nouveauCart = trouve
            ? baseCart.map((i) =>
                i.id === produit.id ? { ...i, quantite: nouvelleQuantite } : i
              )
            : [
                ...baseCart,
                {
                  ...produit,
                  quantite: nouvelleQuantite,
                  id_lignepan: existing.id_lignepan,
                  prix_applique: prixApplique,
                },
              ];
          setCart(nouveauCart);
          setIdEntreprise(produit.id_entreprise);
          if (panierId) setIdPanier(panierId);

          const { error: updateError } = await supabase
            .from('ligne_panier')
            .update({ quantite: nouvelleQuantite })
            .eq('id_lignepan', existing.id_lignepan);
          if (updateError) throw updateError;
          return;
        }

        nouveauCart = [
          ...baseCart,
          {
            ...produit,
            quantite,
            id_lignepan: null,
            prix_applique: prixApplique,
          },
        ];
        setCart(nouveauCart);
        setIdEntreprise(produit.id_entreprise);

        // Création du panier si besoin
        if (!panierId) {
          const { data: newPanier, error: createError } = await supabase
            .from('panier')
            .insert({ id_client: userId, id_entreprise: produit.id_entreprise })
            .select('id_panier')
            .single();
          if (createError) throw createError;
          panierId = newPanier.id_panier;
        }
        setIdPanier(panierId);

        const { data: ligne, error: insertError } = await supabase
          .from('ligne_panier')
          .insert({
            id_panier: panierId,
            id_produit: produit.id,
            quantite,
            prix_applique: prixApplique,
          })
          .select('id_lignepan')
          .single();
        if (insertError) throw insertError;

        // On range l'id de la ligne dans l'item local
        setCart(
          cartRef.current.map((i) =>
            i.id === produit.id ? { ...i, id_lignepan: ligne.id_lignepan } : i
          )
        );
      } catch (error) {
        console.error('Erreur ajout panier:', error);
        annuler();
        Alert.alert('Erreur', "Impossible d'ajouter le produit");
      }
    },
    [userId, resetLocal, setCart, setIdEntreprise, setIdPanier]
  );

  const addToCart = useCallback(
    (produit, quantite = 1) => {
      if (!userId) {
        Alert.alert('Connexion requise', 'Connectez-vous pour ajouter au panier');
        return Promise.resolve();
      }

      if (!produit?.id_entreprise) {
        console.error('Produit sans id_entreprise:', produit);
        Alert.alert(
          'Erreur',
          "Ce produit n'est pas rattaché à une entreprise. Contactez le support."
        );
        return Promise.resolve();
      }

      // Anti double-clic : même produit déjà en cours d'ajout -> on ignore
      if (enCoursRef.current.has(produit.id)) return Promise.resolve();
      enCoursRef.current.add(produit.id);

      // Les ajouts passent l'un après l'autre (évite deux paniers créés en double)
      const tache = fileAjoutRef.current
        .then(() => ajouterInterne(produit, quantite))
        .finally(() => enCoursRef.current.delete(produit.id));
      fileAjoutRef.current = tache.catch(() => {});
      return tache;
    },
    [userId, ajouterInterne]
  );

  // ---------- Retrait ----------
  const removeFromCart = useCallback(
    async (produitId) => {
      if (!userId) {
        Alert.alert('Connexion requise', 'Connectez-vous pour modifier le panier');
        return;
      }
      const panierId = idPanierRef.current;
      if (!panierId) return;

      const cartAvant = cartRef.current;
      setCart(cartAvant.filter((i) => i.id !== produitId)); // immédiat

      try {
        const { error: deleteError } = await supabase
          .from('ligne_panier')
          .delete()
          .eq('id_panier', panierId)
          .eq('id_produit', produitId);
        if (deleteError) throw deleteError;
      } catch (error) {
        console.error('Erreur suppression:', error);
        setCart(cartAvant);
        Alert.alert('Erreur', 'Impossible de retirer le produit');
      }
    },
    [userId, setCart]
  );

  // ---------- Quantité ----------
  const updateQuantity = useCallback(
    async (produitId, nouvelleQuantite, stock) => {
      if (nouvelleQuantite > stock) {
        Alert.alert('Stock insuffisant', `Stock disponible : ${stock} unités`);
        return;
      }

      if (nouvelleQuantite <= 0) {
        await removeFromCart(produitId);
        return;
      }

      const panierId = idPanierRef.current;
      if (!userId || !panierId) return;

      const cartAvant = cartRef.current;
      setCart(
        cartAvant.map((i) =>
          i.id === produitId ? { ...i, quantite: nouvelleQuantite } : i
        )
      ); // immédiat

      try {
        const { error: updateError } = await supabase
          .from('ligne_panier')
          .update({ quantite: nouvelleQuantite })
          .eq('id_panier', panierId)
          .eq('id_produit', produitId);
        if (updateError) throw updateError;
      } catch (error) {
        console.error('Erreur mise à jour:', error);
        setCart(cartAvant);
        Alert.alert('Erreur', 'Impossible de mettre à jour la quantité');
      }
    },
    [userId, removeFromCart, setCart]
  );

  // ---------- Vider ----------
  const clearCart = useCallback(async () => {
    const panierId = idPanierRef.current;
    if (!userId || !panierId) {
      resetLocal();
      return;
    }

    const cartAvant = cartRef.current;
    const entAvant = idEntrepriseRef.current;
    resetLocal(); // immédiat

    try {
      await supprimerPanierEnBase(panierId);
    } catch (error) {
      console.error('Erreur vidage panier:', error);
      setCart(cartAvant);
      setIdEntreprise(entAvant);
      setIdPanier(panierId);
      Alert.alert('Erreur', 'Impossible de vider le panier');
    }
  }, [userId, resetLocal, setCart, setIdEntreprise, setIdPanier]);

  const getTotal = useCallback(
    () =>
      cart.reduce(
        (sum, item) =>
          sum + (item.prix_applique ?? item.prix_produit) * item.quantite,
        0
      ),
    [cart]
  );

  const getItemCount = useCallback(
    () => cart.reduce((sum, item) => sum + item.quantite, 0),
    [cart]
  );

  // Se relance seulement quand l'UTILISATEUR change (pas à chaque nouvel objet user)
  useEffect(() => {
    if (userId) {
      loadCart();
    } else {
      resetLocal();
    }
  }, [userId, loadCart, resetLocal]);

  const value = useMemo(
    () => ({
      cart,
      loading,
      idEntreprise,
      idPanier,
      addToCart,
      removeFromCart,
      updateQuantity,
      clearCart,
      getTotal,
      getItemCount,
      refreshCart: loadCart,
    }),
    [
      cart,
      loading,
      idEntreprise,
      idPanier,
      addToCart,
      removeFromCart,
      updateQuantity,
      clearCart,
      getTotal,
      getItemCount,
      loadCart,
    ]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
};

export const useCart = () => {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within CartProvider');
  }
  return context;
};