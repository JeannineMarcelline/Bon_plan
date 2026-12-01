import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Image,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Modal,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { supabase } from "../lib/supabase";

// Crée le profil s'il n'existe pas (non bloquant)
async function verifierProfil(authUser) {
  try {
    const { data: profil, error } = await supabase
      .from("utilisateurs")
      .select("id")
      .eq("id", authUser.id)
      .maybeSingle();

    if (!error && !profil) {
      await supabase.from("utilisateurs").insert({
        id: authUser.id,
        nom: authUser.user_metadata?.nom || "Utilisateur",
        email: authUser.email,
        role: authUser.user_metadata?.role || "client",
      });
    }
  } catch (e) {
    console.error("Erreur vérification profil:", e);
  }
}

export default function LoginScreen({ navigation }) {
  
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const [modalForgotVisible, setModalForgotVisible] = useState(false);
  const [emailForgot, setEmailForgot] = useState('');
  const [loadingForgot, setLoadingForgot] = useState(false);


  
  const isValidEmail = (value) => {
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
  };

 
  const canSubmit =
    email.trim().length > 0 && password.length > 0 && !loading;

  
  const handleLogin = async () => {
    
    if (!email.trim() || !password) {
      Alert.alert("Champs manquants", "Veuillez remplir tous les champs.");
      return;
    }

    if (!isValidEmail(email.trim())) {
      Alert.alert(
        "Email invalide",
        "Veuillez entrer une adresse email valide (ex : nom@exemple.com)."
      );
      return;
    }

    
    setLoading(true);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password: password,
      });

    
      if (error) {
        
        const msg = error.message || "";

        if (msg.includes("Invalid login credentials")) {
        
          Alert.alert(
            "Connexion refusée",
            "Email ou mot de passe incorrect."
          );
        } else if (msg.includes("Email not confirmed")) {
        
          Alert.alert(
            "Email non confirmé",
            "Veuillez vérifier votre boîte mail et cliquer sur le lien de confirmation."
          );
        } else if (msg.includes("Too many requests")) {
          Alert.alert(
            "Trop de tentatives",
            "Veuillez patienter quelques minutes avant de réessayer."
          );
        } else {
        
          Alert.alert("Erreur", msg);
        }
        return;
      }

     
      // Le profil est vérifié en arrière-plan : on ne fait plus attendre l'utilisateur
      verifierProfil(data.user);
    } catch (error) {
      console.error("Erreur login:", error);
      Alert.alert("Erreur", "Une erreur inattendue est survenue.");
    } finally {
     
      setLoading(false);
    }
  };

    const handleForgotPassword = async () => {
    if (!emailForgot.trim()) {
      Alert.alert('Erreur', 'Veuillez saisir votre email.');
      return;
    }

    setLoadingForgot(true);
    try {
     
      const { data: userData, error: userError } = await supabase
        .from('utilisateurs')
        .select('id, nom')
        .eq('email', emailForgot.trim().toLowerCase())
        .maybeSingle();

      if (userError) throw userError;

      if (!userData) {
        Alert.alert('Information', "Si cet email existe, l'administrateur sera notifié.");
        setModalForgotVisible(false);
        return;
      }

      // On cherche un admin
      const { data: adminData } = await supabase
        .from('utilisateurs')
        .select('id')
        .eq('role', 'admin')
        .limit(1)
        .maybeSingle();

      if (adminData) {
        await supabase.from('notifications').insert({
          utilisateur_id: adminData.id,
          titre: 'Demande de réinitialisation de mot de passe',
          message: `L'utilisateur ${userData.nom} (${emailForgot.trim()}) a oublié son mot de passe. Veuillez le contacter.`,
          lue: false,
        });
      }

      Alert.alert(
        'Demande envoyée',
        "Votre demande a été transmise à l'administrateur. Il vous contactera pour réinitialiser votre mot de passe."
      );
      setModalForgotVisible(false);
      setEmailForgot('');
    } catch (error) {
      console.error('Erreur mot de passe oublié:', error);
      Alert.alert('Erreur', "Impossible d'envoyer la demande.");
    } finally {
      setLoadingForgot(false);
    }
  };
 
  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 20}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.content}>
            
            <View style={styles.header}>
              <Image
                source={require("../../assets/bonPlan.jpg")}
                style={styles.logo}
              />
              <Text style={styles.subtitle}>Connectez-vous</Text>
            </View>

           
            <View style={styles.form}>
             
              <View style={styles.inputContainer}>
                <Text style={styles.label}>Email</Text>
                <TextInput
                  style={styles.input}
                  placeholder="votre@email.com"
                  placeholderTextColor="#9CA3AF"
                  value={email}
                  onChangeText={setEmail}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  autoCorrect={false}
                  editable={!loading} 
                />
              </View>

           
              <View style={styles.inputContainer}>
                <Text style={styles.label}>Mot de passe</Text>
                <View style={styles.passwordContainer}>
                  <TextInput
                    style={styles.passwordInput}
                    placeholder="Votre mot de passe"
                    placeholderTextColor="#9CA3AF"
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry={!showPassword}
                    editable={!loading}
                  />
                  <TouchableOpacity
                    style={styles.eyeIcon}
                    onPress={() => setShowPassword(!showPassword)}
                  >
                    <Ionicons
                      name={showPassword ? "eye-off-outline" : "eye-outline"}
                      size={22}
                      color="#7f8c8d"
                    />
                  </TouchableOpacity>
                </View>
              </View>

             
              <TouchableOpacity
                style={[
                  styles.loginButton,
                  !canSubmit && styles.loginButtonDisabled,
                ]}
                onPress={handleLogin}
                disabled={!canSubmit}
              >
                <Text style={styles.loginButtonText}>
                  {loading ? "Connexion..." : "Se connecter"}
                </Text>
              </TouchableOpacity>

             <TouchableOpacity
                style={{ marginTop: 16, alignItems: 'center' }}
                onPress={() => setModalForgotVisible(true)}
                disabled={loading}
              >
                <Text style={{ color: '#007BFF', fontSize: 14 }}>
                  Mot de passe oublié ?
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.registerLink}
                onPress={() => navigation.navigate("Register")}
                disabled={loading}
              >
                <Text style={styles.registerLinkText}>
                  <Text style={styles.registerLinkBold}>S'inscrire</Text>
                </Text>
              </TouchableOpacity>
            </View>
          </View>

        </ScrollView>
      </KeyboardAvoidingView>
            {/* MODALE MOT DE PASSE OUBLIÉ */}
      <Modal visible={modalForgotVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Mot de passe oublié</Text>
            <Text style={styles.modalSubtitle}>
              Saisissez votre email. L'administrateur sera notifié pour vous aider.
            </Text>
            <TextInput
              style={styles.input}
              placeholder="votre@email.com"
              placeholderTextColor="#9CA3AF"
              value={emailForgot}
              onChangeText={setEmailForgot}
              keyboardType="email-address"
              autoCapitalize="none"
              editable={!loadingForgot}
            />
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
              <TouchableOpacity
                style={{ flex: 1, padding: 12, backgroundColor: '#f0f0f0', borderRadius: 8, alignItems: 'center' }}
                onPress={() => setModalForgotVisible(false)}
                disabled={loadingForgot}
              >
                <Text style={{ color: '#374151', fontWeight: '600' }}>Annuler</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={{ flex: 1, padding: 12, backgroundColor: '#007BFF', borderRadius: 8, alignItems: 'center' }}
                onPress={handleForgotPassword}
                disabled={loadingForgot}
              >
                <Text style={{ color: '#fff', fontWeight: 'bold' }}>
                  {loadingForgot ? 'Envoi...' : 'Envoyer'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f5f5f5" },
  scrollContent: { flexGrow: 1, justifyContent: "center" },
  content: { flex: 1, justifyContent: "center", padding: 20 },
  logo: { width: 85, height: 85, resizeMode: "contain" },
  header: { alignItems: "center", marginBottom: 30 },
  subtitle: { fontSize: 18, color: "#7f8c8d", marginTop: 4 },
  form: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 3,
  },
  inputContainer: { marginBottom: 16 },
  label: {
    fontSize: 14,
    fontWeight: "600",
    color: "#2c3e50",
    marginBottom: 6,
  },
  input: {
    backgroundColor: "#f8f9fa",
    borderRadius: 10,
    padding: 14,
    fontSize: 16,
    borderWidth: 1,
    borderColor: "#e0e0e0",
    color: "#2c3e50",
  },
  passwordContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#f8f9fa",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#e0e0e0",
  },
  passwordInput: {
    flex: 1,
    padding: 14,
    fontSize: 16,
    color: "#2c3e50",
  },
  eyeIcon: { paddingHorizontal: 14 },
  loginButton: {
    backgroundColor: "#007BFF",
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: "center",
    marginTop: 8,
  },
  loginButtonDisabled: { backgroundColor: "#B0C4DE" },
  loginButtonText: { fontSize: 16, fontWeight: "bold", color: "#fff" },
  registerLink: { marginTop: 16, alignItems: "center" },
  registerLinkText: { fontSize: 14, color: "#7f8c8d" },
  registerLinkBold: { color: "#007BFF", fontWeight: "bold" },

    modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 20,
    width: '100%',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#111827',
    marginBottom: 8,
  },
  modalSubtitle: {
    fontSize: 13,
    color: '#6B7280',
    marginBottom: 16,
  },
});