export const CATEGORIE_CONFIG = {

  'Hôtel': {
    mode: 'reservation',
    besoinDuree: true,
    besoinAdresse: false,
    vocabulaire: {
      produit: 'chambre', produitPluriel: 'chambres',
      article: 'chambre', articlePluriel: 'chambres',
      panier: 'sélection', commande: 'réservation', commandePluriel: 'réservations',
      livraison: 'séjour', verbeCommande: 'Réserver',
      stock: 'Chambres disponibles', description: 'Détails de la chambre', prix: 'Tarif / nuit',
    },
    raisonsAnnulation: ['Chambre indisponible à ces dates', 'Surcharge de réservations', 'Problème de maintenance', 'Erreur de tarif', 'Autre'],
  },

   'Vente': {
    mode: 'commande',
    besoinDuree: false,
    besoinAdresse: true,
    vocabulaire: {
      produit: 'article', produitPluriel: 'articles', article: 'article', articlePluriel: 'articles',
      panier: 'panier', commande: 'commande', commandePluriel: 'commandes',
      livraison: 'livraison', verbeCommande: 'Commander',
      stock: 'Stock disponible', description: 'Description', prix: 'Prix',
    },
    raisonsAnnulation: ['Rupture de stock', 'Trop de commandes', 'Erreur de prix', 'Autre'],
  },

   'Restaurant': {
    mode: 'commande',
    besoinDuree: false,
    besoinAdresse: true,
    vocabulaire: {
      produit: 'plat', produitPluriel: 'plats', article: 'plat', articlePluriel: 'plats',
      panier: 'panier', commande: 'commande', commandePluriel: 'commandes',
      livraison: 'livraison', verbeCommande: 'Commander',
      stock: 'Plats disponibles', description: 'Description du plat', prix: 'Prix',
    },
    raisonsAnnulation: ['Rupture de stock', 'Trop de commandes en cours', 'Ingrédient manquant', 'Erreur de prix', 'Autre'],
  },

   'Formation': {
    mode: 'reservation_duree',
    besoinDuree: true,
    besoinAdresse: true,
    vocabulaire: {
      produit: 'formation', produitPluriel: 'formations', article: 'formation', articlePluriel: 'formations',
      panier: 'sélection', commande: 'inscription', commandePluriel: 'inscriptions',
      livraison: 'session', verbeCommande: "S'inscrire",
      stock: 'Places disponibles', description: 'Programme de la formation', prix: 'Frais de formation',
    },
    raisonsAnnulation: ['Formation annulée', 'Nombre minimum non atteint', 'Problème de formateur', 'Erreur de tarif', 'Autre'],
  },

  'Cyber café': {
    mode: 'reservation_duree',
    besoinDuree: true,
    besoinAdresse: false,
    vocabulaire: {
      produit: 'poste', produitPluriel: 'postes', article: 'poste', articlePluriel: 'postes',
      panier: 'sélection', commande: 'réservation', commandePluriel: 'réservations',
      livraison: 'session', verbeCommande: 'Réserver',
      stock: 'Postes disponibles', description: 'Détails du poste', prix: 'Tarif / heure',
    },
    raisonsAnnulation: ['Poste indisponible à cette heure', 'Surcharge de réservations', 'Problème technique', 'Erreur de tarif', 'Autre'],
  },

  'Location de salle': {
    mode: 'reservation_duree',
    besoinDuree: true,
    besoinAdresse: false,
    vocabulaire: {
      produit: 'salle', produitPluriel: 'salles', article: 'salle', articlePluriel: 'salles',
      panier: 'sélection', commande: 'réservation', commandePluriel: 'réservations',
      livraison: 'événement', verbeCommande: 'Réserver',
      stock: 'Salles disponibles', description: "Détails de l'événement", prix: 'Tarif / jour',
    },
    raisonsAnnulation: ['Salle indisponible à cette date', 'Surcharge de réservations', 'Problème de maintenance', 'Erreur de tarif', 'Autre'],
  },

  'Location de véhicule': {
    mode: 'reservation_duree',
    besoinDuree: true,
    besoinAdresse: true,
    vocabulaire: {
      produit: 'véhicule', produitPluriel: 'véhicules', article: 'véhicule', articlePluriel: 'véhicules',
      panier: 'sélection', commande: 'réservation', commandePluriel: 'réservations',
      livraison: 'location', verbeCommande: 'Réserver',
      stock: 'Véhicules disponibles', description: 'Détails du véhicule', prix: 'Tarif / jour',
    },
    raisonsAnnulation: ['Véhicule indisponible à ces dates', 'Surcharge de réservations', 'Problème mécanique', 'Erreur de tarif', 'Autre'],
  },

  'Tourisme': {
    mode: 'reservation_duree',
    besoinDuree: true,
    besoinAdresse: true,
    vocabulaire: {
      produit: 'circuit', produitPluriel: 'circuits', article: 'circuit', articlePluriel: 'circuits',
      panier: 'sélection', commande: 'réservation', commandePluriel: 'réservations',
      livraison: 'voyage', verbeCommande: 'Réserver',
      stock: 'Places disponibles', description: 'Description du circuit', prix: 'Tarif / personne',
    },
    raisonsAnnulation: ['Circuit annulé', 'Places insuffisantes', 'Météo défavorable', 'Erreur de tarif', 'Autre'],
  },

  'Formation': {
    mode: 'reservation_duree',
    besoinDuree: true,
    besoinAdresse: true,
    vocabulaire: {
      produit: 'formation', produitPluriel: 'formations', article: 'formation', articlePluriel: 'formations',
      panier: 'sélection', commande: 'inscription', commandePluriel: 'inscriptions',
      livraison: 'session', verbeCommande: "S'inscrire",
      stock: 'Places disponibles', description: 'Programme de la formation', prix: 'Frais de formation',
    },
    raisonsAnnulation: ['Formation annulée', 'Nombre minimum non atteint', 'Problème de formateur', 'Erreur de tarif', 'Autre'],
  },


  'Boulangerie / Pâtisserie': {
    mode: 'commande',
    besoinDuree: false,
    besoinAdresse: true,
    vocabulaire: {
      produit: 'article', produitPluriel: 'articles', article: 'article', articlePluriel: 'articles',
      panier: 'panier', commande: 'commande', commandePluriel: 'commandes',
      livraison: 'livraison', verbeCommande: 'Commander',
      stock: 'Stock disponible', description: 'Description', prix: 'Prix',
    },
    raisonsAnnulation: ['Rupture de stock', 'Trop de commandes', 'Erreur de prix', 'Autre'],
  },



  'Pharmacie': {
    mode: 'commande',
    besoinDuree: false,
    besoinAdresse: true,
    vocabulaire: {
      produit: 'médicament', produitPluriel: 'médicaments', article: 'médicament', articlePluriel: 'médicaments',
      panier: 'panier', commande: 'commande', commandePluriel: 'commandes',
      livraison: 'livraison', verbeCommande: 'Commander',
      stock: 'Stock disponible', description: 'Description du médicament', prix: 'Prix',
    },
    raisonsAnnulation: ['Rupture de stock', 'Ordonnance requise', 'Erreur de prix', 'Autre'],
  },

  'Pressing': {
    mode: 'commande',
    besoinDuree: false,
    besoinAdresse: true,
    vocabulaire: {
      produit: 'vêtement', produitPluriel: 'vêtements', article: 'vêtement', articlePluriel: 'vêtements',
      panier: 'panier', commande: 'commande', commandePluriel: 'commandes',
      livraison: 'retrait', verbeCommande: 'Commander',
      stock: 'Disponible', description: 'Description', prix: 'Tarif',
    },
    raisonsAnnulation: ['Indisponible', 'Erreur de tarif', 'Autre'],
  },

  'Loisirs': {
    mode: 'commande',
    besoinDuree: false,
    besoinAdresse: true,
    vocabulaire: {
      produit: 'activité', produitPluriel: 'activités', article: 'activité', articlePluriel: 'activités',
      panier: 'sélection', commande: 'réservation', commandePluriel: 'réservations',
      livraison: 'activité', verbeCommande: 'Réserver',
      stock: 'Places disponibles', description: "Description de l'activité", prix: 'Tarif',
    },
    raisonsAnnulation: ['Activité complète', 'Problème technique', 'Météo défavorable', 'Erreur de tarif', 'Autre'],
  },

  'Transport': {
    mode: 'commande',
    besoinDuree: false,
    besoinAdresse: false,
    vocabulaire: {
      produit: 'trajet', produitPluriel: 'trajets', article: 'trajet', articlePluriel: 'trajets',
      panier: 'sélection', commande: 'réservation', commandePluriel: 'réservations',
      livraison: 'voyage', verbeCommande: 'Réserver',
      stock: 'Places disponibles', description: 'Détails du trajet', prix: 'Tarif',
    },
    raisonsAnnulation: ['Départ annulé', 'Véhicule indisponible', 'Erreur de tarif', 'Autre'],
  },

  // ─────────── MODE DEVIS (demande de service) ───────────

  'Photographe': {
    mode: 'devis',
    afficherStock: false,      
    afficherPromotion: false,  
    typeDemande: 'contact',      
    besoinDuree: false,
    besoinAdresse: true,
    vocabulaire: {
      produit: 'prestation', produitPluriel: 'prestations', article: 'prestation', articlePluriel: 'prestations',
      panier: null, commande: 'demande', commandePluriel: 'demandes',
      livraison: 'prestation', verbeCommande: 'Demander un devis',
      stock: 'Disponibilité', description: 'Description de la prestation', prix: 'Tarif indicatif',
    },
    raisonsAnnulation: ['Indisponible à cette date', 'Surcharge de demandes', 'Erreur de tarif', 'Autre'],
  },

  'Immobilier': {
    mode: 'devis',
    afficherStock: false,      
    afficherPromotion: false,  
    typeDemande: 'visite',       
    besoinDuree: false,
    besoinAdresse: true,
    vocabulaire: {
      produit: 'bien', produitPluriel: 'biens', article: 'bien', articlePluriel: 'biens',
      panier: null, commande: 'visite', commandePluriel: 'visites',
      livraison: 'transaction', verbeCommande: 'Demander une visite',
      stock: 'Disponible', description: 'Description du bien', prix: 'Prix',
    },
    raisonsAnnulation: ['Bien déjà vendu ou loué', 'Indisponible pour visite', 'Erreur de prix', 'Autre'],
  },

  'Activités professionnelles': {
    mode: 'devis',
    afficherStock: false,      
    afficherPromotion: false, 
    typeDemande: 'devis',        
    besoinDuree: false,
    besoinAdresse: true,
    vocabulaire: {
      produit: 'service', produitPluriel: 'services', article: 'service', articlePluriel: 'services',
      panier: null, commande: 'demande', commandePluriel: 'demandes',
      livraison: 'intervention', verbeCommande: 'Demander un service',
      stock: 'Disponibilité', description: 'Description de la prestation', prix: 'Tarif indicatif',
    },
    raisonsAnnulation: ['Prestation impossible', 'Surcharge de demandes', 'Erreur de tarif', 'Autre'],
  },

  'Services': {
    mode: 'devis',
    afficherStock: false,     
    afficherPromotion: false, 
    typeDemande: 'devis',       
    besoinDuree: false,
    besoinAdresse: true,
    vocabulaire: {
      produit: 'service', produitPluriel: 'services', article: 'service', articlePluriel: 'services',
      panier: null, commande: 'demande', commandePluriel: 'demandes',
      livraison: 'intervention', verbeCommande: 'Demander un service',
      stock: 'Disponibilité', description: 'Description du service', prix: 'Tarif indicatif',
    },
    raisonsAnnulation: ['Service indisponible', 'Surcharge de demandes', 'Erreur de tarif', 'Autre'],
  },
 

  'Beauté': {
    mode: 'rendez_vous',
    afficherStock: false,
    afficherPromotion: false,
    besoinDuree: false,
    besoinAdresse: true,
    vocabulaire: {
      produit: 'prestation', produitPluriel: 'prestations', article: 'prestation', articlePluriel: 'prestations',
      panier: null, commande: 'rendez-vous', commandePluriel: 'rendez-vous',
      livraison: 'rendez-vous', verbeCommande: 'Prendre rendez-vous',
      stock: 'Disponibilité', description: 'Description de la prestation', prix: 'Tarif',
    },
    raisonsAnnulation: ['Indisponible à cette heure', 'Surcharge de rendez-vous', 'Erreur de tarif', 'Autre'],
  },

  'Coiffeur': {
    mode: 'rendez_vous',
    afficherStock: false,
    afficherPromotion: false,
    besoinDuree: false,
    besoinAdresse: true,
    vocabulaire: {
      produit: 'prestation', produitPluriel: 'prestations', article: 'prestation', articlePluriel: 'prestations',
      panier: null, commande: 'rendez-vous', commandePluriel: 'rendez-vous',
      livraison: 'rendez-vous', verbeCommande: 'Prendre rendez-vous',
      stock: 'Disponibilité', description: 'Description de la prestation', prix: 'Tarif',
    },
    raisonsAnnulation: ['Indisponible à cette heure', 'Surcharge de rendez-vous', 'Erreur de tarif', 'Autre'],
  },

  'Santé': {
    mode: 'rendez_vous',
    afficherStock: false,
    afficherPromotion: false,
    besoinDuree: false,
    besoinAdresse: true,
    vocabulaire: {
      produit: 'consultation', produitPluriel: 'consultations', article: 'consultation', articlePluriel: 'consultations',
      panier: null, commande: 'rendez-vous', commandePluriel: 'rendez-vous',
      livraison: 'rendez-vous', verbeCommande: 'Prendre rendez-vous',
      stock: 'Disponibilité', description: 'Description de la consultation', prix: 'Tarif',
    },
    raisonsAnnulation: ['Indisponible à cette heure', 'Surcharge de rendez-vous', 'Erreur de tarif', 'Autre'],
  },
  // ─────────── FALLBACK ───────────

  default: {
    mode: 'commande',
    besoinDuree: false,
    besoinAdresse: true,
    vocabulaire: {
      produit: 'produit', produitPluriel: 'produits', article: 'article', articlePluriel: 'articles',
      panier: 'panier', commande: 'commande', commandePluriel: 'commandes',
      livraison: 'livraison', verbeCommande: 'Commander',
      stock: 'Stock disponible', description: 'Description', prix: 'Prix',
    },
    raisonsAnnulation: ['Rupture de stock', 'Trop de demandes en cours', 'Erreur de prix', 'Erreur de disponibilité', 'Problème de livraison', 'Autre'],
  },
};

export const getConfigCategorie = (nomCategorie) => {
  return CATEGORIE_CONFIG[nomCategorie] || CATEGORIE_CONFIG.default;
};