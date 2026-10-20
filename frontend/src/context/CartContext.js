// context/CartContext.js
import { createContext, useState, useContext, useEffect } from 'react';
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

const CartContext = createContext();

export const CartProvider = ({ children }) => {
  const { user } = useAuth();
  const [cart, setCart] = useState([]);
  const [loading, setLoading] = useState(false);
  const [idEntreprise, setIdEntreprise] = useState(null);
  const [idPanier, setIdPanier] = useState(null);



  const loadCart = async () => {
    if (!user) {
      setCart([]);
      setIdEntreprise(null);
      setIdPanier(null);
      return;
    }

    setLoading(true);
    try {
      // 1. Récupérer l'ID de l'utilisateur (c'est un UUID)
      const userId = user.id;

      // 2. Récupérer le panier du client
      const { data: panierData, error: panierError } = await supabase
        .from('panier')
        .select('id_panier, id_entreprise')
        .eq('id_client', userId)
        .maybeSingle();

      if (panierError) throw panierError;

      if (!panierData) {
        // Pas de panier existant
        setCart([]);
        setIdEntreprise(null);
        setIdPanier(null);
        setLoading(false);
        return;
      }

      const { data: lignesData, error: lignesError } = await supabase
        .from('ligne_panier')
        .select(`
          id_lignepan,
          quantite,
          prix_applique,
          produits (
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
          )
        `)
        .eq('id_panier', panierData.id_panier);    

      if (lignesError) throw lignesError;

       const cartItems = lignesData.map((ligne) => ({
        ...ligne.produits,
        quantite: ligne.quantite,
        id_lignepan: ligne.id_lignepan,
        prix_applique: ligne.prix_applique ?? ligne.produits?.prix_produit,
      }));   

      setCart(cartItems);
      setIdEntreprise(panierData.id_entreprise);
      setIdPanier(panierData.id_panier);

    } catch (error) {
      console.error('Erreur chargement panier:', error);
    } finally {
      setLoading(false);
    }
  };



const addToCart = async (produit, quantite = 1) => {
  if (!user) {
    Alert.alert('Connexion requise', 'Connectez-vous pour ajouter au panier');
    return;
  }

 
  if (!produit.id_entreprise) {
    console.error(' Produit sans id_entreprise:', produit);
    Alert.alert(
      'Erreur',
      'Ce produit n\'est pas rattaché à une entreprise. Contactez le support.'
    );
    return;
  }

  setLoading(true);
  try {
    const userId = user.id;

   
    const { data: panierExistant, error: panierError } = await supabase
      .from('panier')
      .select('id_panier')
      .eq('id_client', userId)
      .maybeSingle();

    if (panierError) throw panierError;

    let panierId;

    if (panierExistant) {
     
      panierId = panierExistant.id_panier;

      const { error: updateEntrepriseError } = await supabase
        .from('panier')
        .update({ id_entreprise: produit.id_entreprise })
        .eq('id_panier', panierId);

      if (updateEntrepriseError) throw updateEntrepriseError;

    } else {
     
      const { data: newPanier, error: createError } = await supabase
        .from('panier')
        .insert({
          id_client: userId,
          id_entreprise: produit.id_entreprise,
        })
        .select('id_panier')
        .single();

      if (createError) throw createError;
      panierId = newPanier.id_panier;
    }

    setIdPanier(panierId);
    setIdEntreprise(produit.id_entreprise);

    const { data: existing, error: existingError } = await supabase
      .from('ligne_panier')
      .select('id_lignepan, quantite')
      .eq('id_panier', panierId)
      .eq('id_produit', produit.id)
      .maybeSingle();

    if (existingError) throw existingError;

    if (existing) {
      // Mettre à jour la quantité
      const nouvelleQuantite = existing.quantite + quantite;
      const { error: updateError } = await supabase
        .from('ligne_panier')
        .update({ quantite: nouvelleQuantite })
        .eq('id_lignepan', existing.id_lignepan);

      if (updateError) throw updateError;

       } else {
      
      const enPromo = estEnPromoActive(produit);
      const prixApplique = enPromo
        ? produit.prix_promo
        : produit.prix_produit;

      const { error: insertError } = await supabase
        .from('ligne_panier')
        .insert({
          id_panier: panierId,
          id_produit: produit.id,
          quantite: quantite,
          prix_applique: prixApplique,
        });

      if (insertError) throw insertError;

      Alert.alert(' Succès', `${produit.nom_produit} ajouté au panier`);
    }
  
    await loadCart();

  } catch (error) {
    console.error('Erreur ajout panier:', error);
    Alert.alert('Erreur', 'Impossible d\'ajouter le produit');
  } finally {
    setLoading(false);
  }
};
  

  const removeFromCart = async (produitId) => {
    if (!user) {
      Alert.alert('Connexion requise', 'Connectez-vous pour modifier le panier');
      return;
    }

    if (!idPanier) return;

    setLoading(true);
    try {
     
      const { error: deleteError } = await supabase
        .from('ligne_panier')
        .delete()
        .eq('id_panier', idPanier)
        .eq('id_produit', produitId);

      if (deleteError) throw deleteError;

      await loadCart();

    } catch (error) {
      console.error('Erreur suppression:', error);
      Alert.alert('Erreur', 'Impossible de retirer le produit');
    } finally {
      setLoading(false);
    }
  };

  
  const updateQuantity = async (produitId, nouvelleQuantite, stock) => {
    if (nouvelleQuantite > stock) {
      Alert.alert('Stock insuffisant', `Stock disponible : ${stock} unités`);
      return;
    }

    if (nouvelleQuantite <= 0) {
      await removeFromCart(produitId);
      return;
    }

    if (!user || !idPanier) return;

    setLoading(true);
    try {
     
      const { error: updateError } = await supabase
        .from('ligne_panier')
        .update({ quantite: nouvelleQuantite })
        .eq('id_panier', idPanier)
        .eq('id_produit', produitId);

      if (updateError) throw updateError;

      // Mettre à jour localement (plus rapide)
      setCart(prev =>
        prev.map(item =>
          item.id === produitId
            ? { ...item, quantite: nouvelleQuantite }
            : item
        )
      );

    } catch (error) {
      console.error('Erreur mise à jour:', error);
      Alert.alert('Erreur', 'Impossible de mettre à jour la quantité');
    } finally {
      setLoading(false);
    }
  };

const clearCart = async () => {
  if (!user || !idPanier) {
    setCart([]);
    setIdEntreprise(null);
    setIdPanier(null);
    return;
  }

  setLoading(true);
  try {
 
    const { error: deleteLignesError } = await supabase
      .from('ligne_panier')
      .delete()
      .eq('id_panier', idPanier);

    if (deleteLignesError) throw deleteLignesError;
    const { error: deletePanierError } = await supabase
      .from('panier')
      .delete()
      .eq('id_panier', idPanier);

    if (deletePanierError) throw deletePanierError;

    setCart([]);
    setIdEntreprise(null);
    setIdPanier(null);
  } catch (error) {
    console.error('Erreur vidage panier:', error);
    Alert.alert('Erreur', 'Impossible de vider le panier');
  } finally {
    setLoading(false);
  }
};
 

  const clearCartAndAdd = async (produit, quantite) => {
    await clearCart();
    await addToCart(produit, quantite);
  };

  const getTotal = () => {
    return cart.reduce(
      (sum, item) =>
        sum + (item.prix_applique ?? item.prix_produit) * item.quantite,
      0
    );
  };

  const getItemCount = () => {
    return cart.reduce((sum, item) => sum + item.quantite, 0);
  };


  useEffect(() => {
    if (user) {
      loadCart();
    } else {
      setCart([]);
      setIdEntreprise(null);
      setIdPanier(null);
    }
  }, [user]);

  

  const value = {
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
  };

  return (
    <CartContext.Provider value={value}>
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within CartProvider');
  }
  return context;
};