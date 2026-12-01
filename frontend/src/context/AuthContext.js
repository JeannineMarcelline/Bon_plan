import React, {
  createContext,
  useState,
  useContext,
  useEffect,
  useRef,
  useCallback,
  useMemo,
} from 'react';
import { supabase } from '../lib/supabase';
import { setCache, getCache } from '../database/Offlinecache';

const AuthContext = createContext();

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const cleProfil = (id) => `profil_${id}`;

// Récupère le profil en base (pas de retry sauf si demandé)
async function fetchProfile(authUser, retriesLeft = 1) {
  if (!authUser) return null;

  const { data: profil, error } = await supabase
    .from('utilisateurs')
    .select('*')
    .eq('id', authUser.id)
    .maybeSingle();

  if (error) {
    console.log('Erreur récupération profil:', error.message);
  }

  if (!profil && retriesLeft > 0) {
    await wait(400);
    return fetchProfile(authUser, retriesLeft - 1);
  }

  return {
    id: authUser.id,
    email: authUser.email,
    ...profil,
  };
}

export function AuthProvider({ children }) {
  const [user, setUserState] = useState(null);
  const [loading, setLoading] = useState(true);

  const isRegisteringRef = useRef(false);
  const userRef = useRef(null);

  // Ne change la référence de `user` que si son contenu change vraiment
  // (évite que tous les écrans / contextes se rechargent pour rien)
  const appliquerUser = useCallback((next) => {
    const prev = userRef.current;
    if (prev && next && JSON.stringify(prev) === JSON.stringify(next)) return;
    userRef.current = next;
    setUserState(next);
  }, []);

  // Cache d'abord (affichage immédiat), puis rafraîchissement en arrière-plan
  const chargerProfil = useCallback(
    async (authUser) => {
      let cached = null;
      try {
        cached = await getCache(cleProfil(authUser.id));
      } catch (e) {}

      if (cached && cached.id === authUser.id) {
        appliquerUser(cached);
        fetchProfile(authUser, 0)
          .then((p) => {
            // on ignore si l'utilisateur s'est déconnecté entre-temps
            if (p && p.role && userRef.current?.id === authUser.id) {
              appliquerUser(p);
              Promise.resolve(setCache(cleProfil(authUser.id), p)).catch(() => {});
            }
          })
          .catch(() => {});
        return cached;
      }

      const p = await fetchProfile(authUser);
      appliquerUser(p);
      if (p?.role) {
        Promise.resolve(setCache(cleProfil(authUser.id), p)).catch(() => {});
      }
      return p;
    },
    [appliquerUser]
  );

  useEffect(() => {
    let actif = true;

    const initSession = async () => {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (session?.user && actif) {
          await chargerProfil(session.user);
        }
      } catch (e) {
        console.error('Erreur init session:', e);
      } finally {
        if (actif) setLoading(false);
      }
    };

    initSession();

    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      // Déjà géré par initSession / inutile de recharger le profil
      if (event === 'INITIAL_SESSION' || event === 'TOKEN_REFRESHED') return;

      if (isRegisteringRef.current) {
        setLoading(false);
        return;
      }

      // IMPORTANT : ne jamais appeler Supabase directement dans ce callback
      // (risque de blocage) -> on diffère avec setTimeout
      setTimeout(async () => {
        if (!actif) return;
        try {
          if (session?.user) {
            // Même utilisateur déjà chargé : rien à refaire
            if (event === 'SIGNED_IN' && userRef.current?.id === session.user.id) {
              setLoading(false);
              return;
            }
            await chargerProfil(session.user);
          } else {
            appliquerUser(null);
          }
        } catch (e) {
          console.error('Erreur auth state:', e);
        } finally {
          setLoading(false);
        }
      }, 0);
    });

    return () => {
      actif = false;
      listener?.subscription?.unsubscribe();
    };
  }, [chargerProfil, appliquerUser]);

  const register = useCallback(
    async (nom, email, password, telephone, role = 'user') => {
      isRegisteringRef.current = true;

      try {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { nom, role, telephone },
          },
        });

        if (error) throw error;
        if (data.user) {
          const { error: profilError } = await supabase.from('utilisateurs').upsert({
            id: data.user.id, // même id que dans auth.users
            nom,
            email,
            telephone,
            role,
          });

          if (profilError) {
            console.log('Erreur insertion profil:', profilError.message);
          }
        }

        const fullUser = await fetchProfile(data.user, 2);
        appliquerUser(fullUser);

        return { success: true, user: fullUser };
      } catch (error) {
        return { success: false, error: error.message };
      } finally {
        isRegisteringRef.current = false;
      }
    },
    [appliquerUser]
  );

  const login = useCallback(
    async (email, password) => {
      try {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

        if (error) throw error;

        const fullUser = await chargerProfil(data.user);
        return { success: true, user: fullUser };
      } catch (error) {
        return { success: false, error: error.message };
      }
    },
    [chargerProfil]
  );

  const logout = useCallback(async () => {
    appliquerUser(null); // l'écran change tout de suite
    try {
      await supabase.auth.signOut();
    } catch (e) {
      console.error('Erreur déconnexion:', e);
    }
  }, [appliquerUser]);

  const refreshUser = useCallback(async () => {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session?.user) return;

    const fullUser = await fetchProfile(session.user, 0);
    appliquerUser(fullUser);
    if (fullUser?.role) {
      Promise.resolve(setCache(cleProfil(fullUser.id), fullUser)).catch(() => {});
    }
    return fullUser;
  }, [appliquerUser]);

  const value = useMemo(
    () => ({
      user,
      loading,
      register,
      login,
      logout,
      refreshUser,
      isAuthenticated: !!user,
    }),
    [user, loading, register, login, logout, refreshUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth doit être utilisé à l'intérieur de AuthProvider");
  }
  return context;
};