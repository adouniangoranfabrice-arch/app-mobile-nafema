import { getMe, homeFor } from "@/api/auth";
import { clearToken, getToken } from "@/api/client";
import axios from "axios";
import { Href, Redirect } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";

const LOGIN: Href = "/(auth)/login";

/** Au démarrage : reprend la session enregistrée, sinon ouvre la connexion */
export default function Index() {
  const [target, setTarget] = useState<Href | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      let next: Href = LOGIN;
      try {
        if (await getToken()) {
          const user = await getMe();
          const home = homeFor(user);
          if (home) next = home;
          else await clearToken(); // aucun espace pour ce compte
        }
      } catch (error) {
        // Jeton expiré ou révoqué : on l'efface. Sans réseau, on le garde pour la prochaine fois
        if (axios.isAxiosError(error) && error.response?.status === 401) await clearToken();
      }
      if (alive) setTarget(next);
    })();
    return () => {
      alive = false;
    };
  }, []);

  if (target) return <Redirect href={target} />;
  return (
    <View className="flex-1 items-center justify-center bg-canvas">
      <ActivityIndicator size="large" color="#5238F5" />
    </View>
  );
}
