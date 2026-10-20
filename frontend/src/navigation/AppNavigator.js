import { useState, useEffect, useCallback } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { View, Text, StyleSheet } from 'react-native';

import { createStackNavigator } from '@react-navigation/stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { supabase } from '../lib/supabase';

import HomeScreen from '../screens/HomeScreen';
import CompanyScreen from '../screens/CompanyScreen';
import LoginScreen from '../screens/LoginScreen';
import RegisterScreen from '../screens/RegisterScreen';
import ProfileScreen from '../screens/ProfileScreen';
import EditProfileScreen from '../screens/EditProfilScreen';
import ChangePasswordScreen from '../screens/ChangePasswordScreen';
import AddCompanyScreen from '../screens/AddCompanyScreen';
import AdminScreen from '../screens/AdminScreen';
import AdminVillesScreen from '../screens/AdminVillesScreen';
import AdminCategorie from '../screens/AdminCategorie';
import AdminUserScreen from '../screens/AdminUserScreen';
import ProDashbordScreen from '../screens/ProDashbordScreen';
import AdminEntrepriseScreen from '../screens/AdminEntrepriseScreen';
import AdminSignalementScreen from '../screens/AdminSignalementScreen';
import CompanyVehiculeScreen from '../screens/CompanyVehiculeScreen';
import PlaceScreen from '../screens/PlaceScreen';
import MesReservationsScreen from '../screens/MesReservationsScreen';
import AddVehiculeScreen from '../screens/AddVehiculeScreen';
import MesVehiculesScreen from '../screens/MesVehiculesScreen';
import ProReservation from '../screens/ProReservation';
import EditVehicule from '../screens/EditVehicule';
import TicketScreen from '../screens/TicketScreen';
import AddProduit from '../screens/Produits/AddProduit';
import CartScreen from '../screens/Produits/CartScreen';
import OrderScreen from '../screens/Produits/Client/OrderScreen';
import ClientOrderScreen from '../screens/Produits/Client/ClientOrderScreen';
import ClientOrderDetail from '../screens/Produits/Client/ClientOrderDetail';
import ProOrderScreen from '../screens/Produits/Pro/ProOrderScreen';
import IndisponibiliteScreen from  '../screens/Produits/Pro/IndisponibiliteScreen';
import ProOrderDetailScreen from '../screens/Produits/Pro/ProOrderDetail';
import NotificationsScreen from '../screens/NotificationsScreeen';
import MesProduits from '../screens/Produits/Pro/MesProduits';
import PaymentScreen from '../screens/Produits/Client/PayementScreen';
import AddTrajetScreen from '../screens/AddTrajetScreen';
import MesFavorisScreen from '../screens/MesFavorisScreen';
import ProDemandesScreen from '../screens/Produits/Pro/ProDemandesScreen';
import ClientDemandesScreen from '../screens/Produits/Client/ClientDemandesScreen'


const Stack = createStackNavigator();
const Tab = createBottomTabNavigator();

function HomeStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Home" component={HomeScreen} />
      <Stack.Screen name="Company" component={CompanyScreen} />
      <Stack.Screen name="AddCompany" component={AddCompanyScreen} />
      <Stack.Screen name="ProDashbord" component={ProDashbordScreen} />
      <Stack.Screen name="ProDemandes" component={ProDemandesScreen} />
     <Stack.Screen name="ClientDemandes" component={ClientDemandesScreen} /> 
      <Stack.Screen name="CompanyVehicules" component={CompanyVehiculeScreen} />
      <Stack.Screen name="Places" component={PlaceScreen} />
      <Stack.Screen name="MesReservations" component={MesReservationsScreen} />
      <Stack.Screen name="AddVehicle" component={AddVehiculeScreen} />
      <Stack.Screen name="AddTrajet" component={AddTrajetScreen} />
      <Stack.Screen name="MesVehicules" component={MesVehiculesScreen} />
      <Stack.Screen name="ProReservation" component={ProReservation} />
      <Stack.Screen name="EditVehicule" component={EditVehicule} />
      <Stack.Screen name="TicketScreen" component={TicketScreen} />
      <Stack.Screen name="AddProduit" component={AddProduit} />
      <Stack.Screen name="Order" component={OrderScreen} />
      <Stack.Screen name="ClientOrders" component={ClientOrderScreen} />
      <Stack.Screen name="ClientOrderDetail" component={ClientOrderDetail} />
      <Stack.Screen name="ProOrders" component={ProOrderScreen} />
      <Stack.Screen name="ProOrderDetail" component={ProOrderDetailScreen} />
      <Stack.Screen name="Notifications" component={NotificationsScreen} />
      <Stack.Screen name="EditProfile" component={EditProfileScreen} />
     <Stack.Screen name="ChangePassword" component={ChangePasswordScreen} />
      <Stack.Screen name="MesProduits" component={MesProduits} />
      <Stack.Screen name='indisponibilite' component={IndisponibiliteScreen}/>
       <Stack.Screen name='Payment' component={PaymentScreen}/>
       <Stack.Screen name="MesFavoris" component={MesFavorisScreen} />
    </Stack.Navigator>
  );
}

function AdminStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="AdminDashbord" component={AdminScreen} />
      <Stack.Screen name="AdminVilles" component={AdminVillesScreen} />
      <Stack.Screen name="AdminCategorie" component={AdminCategorie} />
      <Stack.Screen name="AdminUser" component={AdminUserScreen} />
      <Stack.Screen name="AdminEntreprises" component={AdminEntrepriseScreen} />
      <Stack.Screen name="AdminSignalements" component={AdminSignalementScreen} />
    </Stack.Navigator>
  );
}

function ReservationsStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="MesReservationsHome" component={MesReservationsScreen} />
      <Stack.Screen name="TicketScreen" component={TicketScreen} />
    </Stack.Navigator>
  );
}

function MainTabs() {
  const { user } = useAuth();
  const { getItemCount } = useCart();
  const itemCount = getItemCount();

  const [notifNonLue, setNotifNonLue] = useState(0);

  const loadNotifCount = useCallback(async () => {
    if (!user) return;
    const { count, error } = await supabase
      .from('notifications')
      .select('*', { count: 'exact', head: true })
      .eq('utilisateur_id', user.id)
      .eq('lue', false);

    if (error) {
      console.error('Erreur chargement compteur notifs:', error);
      return;
    }
    setNotifNonLue(count || 0);
  }, [user?.id]);

  // Recharge toutes les 30s (filet de sécurité si l'user reste sur un écran)
  useEffect(() => {
    loadNotifCount();
    const interval = setInterval(loadNotifCount, 30000);
    return () => clearInterval(interval);
  }, [loadNotifCount]);

  // Recharge à CHAQUE focus d'un onglet (retour sur l'app, changement d'onglet)
  useFocusEffect(
    useCallback(() => {
      loadNotifCount();
    }, [loadNotifCount])
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#fff' }}>
      <Tab.Navigator
        screenOptions={({ route }) => ({
          tabBarIcon: ({ focused, color, size }) => {
            let iconName;
            if (route.name === 'Accueil') iconName = focused ? 'home' : 'home-outline';
            else if (route.name === 'Profil') iconName = focused ? 'person' : 'person-outline';
            else if (route.name === 'Favoris') iconName = focused ? 'heart' : 'heart-outline';
            // Notifications et Panier ont leurs propres tabBarIcon dans <Tab.Screen>
            if (!iconName) return null;
            return <Ionicons name={iconName} size={size} color={color} />;
          },
          tabBarActiveTintColor: '#007BFF',
          tabBarInactiveTintColor: '#95a5a6',
          headerShown: false,
          tabBarStyle: {
            backgroundColor: '#fff',
            borderTopColor: '#f0f0f0',
            height: 45,
            paddingBottom: 0,
            paddingTop: 7,
            position: 'absolute',
            bottom: 0,
            left: 0,
            right: 0,
            elevation: 0,
          },
          tabBarLabelStyle: {
            fontSize: 11,
            fontWeight: '500',
          },
        })}
      >
        <Tab.Screen name="Accueil" component={HomeStack} />

        <Tab.Screen
          name="Notifications"
          component={NotificationsScreen}
          options={{
            tabBarLabel: 'Notifs',
            tabBarIcon: ({ focused, color, size }) => (
              <View>
                <Ionicons
                  name={focused ? 'notifications' : 'notifications-outline'}
                  size={size}
                  color={color}
                />
                {notifNonLue > 0 && (
                  <View style={styles.badgeNotif}>
                    <Text style={styles.badgeNotifText}>
                      {notifNonLue > 9 ? '9+' : notifNonLue}
                    </Text>
                  </View>
                )}
              </View>
            ),
          }}
        />

        <Tab.Screen name="Profil" component={ProfileScreen} />
             <Tab.Screen
          name="Panier"
          component={CartScreen}
          options={{
            tabBarIcon: ({ focused, color, size }) => (
              <View>
                <Ionicons
                  name={focused ? 'cart' : 'cart-outline'}
                  size={size}
                  color={color}
                />
                {itemCount > 0 && (
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>
                      {itemCount > 9 ? '9+' : itemCount}
                    </Text>
                  </View>
                )}
              </View>
            ),
          }}
        />

        {/* ⭐ AdminStack caché (pas visible dans la tab bar) */}
        <Tab.Screen
          name="admin"
          component={AdminStack}
          options={{
            tabBarButton: () => null,
            tabBarItemStyle: { display: 'none' },
          }}
        />
        

      </Tab.Navigator>
       
    </SafeAreaView>
  );
}

function AuthStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Login" component={LoginScreen} />
      <Stack.Screen name="Register" component={RegisterScreen} />
    </Stack.Navigator>
  );
}

export default function AppNavigator() {
  const { user, loading } = useAuth();

  if (loading) {
    return null;
  }

  return (
    <NavigationContainer>
      {user ? <MainTabs /> : <AuthStack />}
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  badge: {
    position: 'absolute',
    top: -6,
    right: -10,
    backgroundColor: '#DC2626',
    borderRadius: 10,
    minWidth: 18,
    height: 18,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  badgeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: 'bold',
  },
  badgeNotif: {
    position: 'absolute',
    top: -4,
    right: -6,
    backgroundColor: '#DC2626',
    borderRadius: 10,
    minWidth: 18,
    height: 18,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  badgeNotifText: {
    color: '#fff',
    fontSize: 9,
    fontWeight: 'bold',
  },
});