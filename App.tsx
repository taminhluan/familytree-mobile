import { useMemo } from 'react';
import { SafeAreaView, StatusBar, StyleSheet } from 'react-native';

import { createSessionHonoClient } from './src/api/honoClient';
import { getSession, startDemoSession, startGeoadminSession, signOut, useSession } from './src/auth/sessionStore';
import { LoginScreen } from './src/screens/LoginScreen';
import { TreeWorkspaceScreen } from './src/screens/TreeWorkspaceScreen';

/**
 * FamilyTree mobile shell.
 *
 * Signed out -> `LoginScreen` (authenticates against `geoadmin_strapi` only).
 * Signed in  -> `TreeWorkspaceScreen`, which receives a Hono client bound to the
 *               `geoadmin_strapi` JWT for every backend request.
 */
export default function App() {
  const session = useSession();
  const honoClient = useMemo(() => createSessionHonoClient(() => getSession().jwt), []);

  return (
    <SafeAreaView style={styles.root}>
      <StatusBar barStyle="dark-content" />
      {session.mode === null ? (
        <LoginScreen
          onSignedIn={({ jwt, user }) => startGeoadminSession(jwt, user)}
          onStartDemo={startDemoSession}
        />
      ) : (
        <TreeWorkspaceScreen session={session} honoClient={honoClient} onSignOut={signOut} />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0F172A' },
});
