import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { loginWithGeoadmin, type GeoadminSession } from '../auth/geoadminAuth';
import { geoadminStrapiUrl } from '../config/env';

export interface LoginScreenProps {
  /** Called with the `geoadmin_strapi` session after a successful login. */
  onSignedIn: (session: GeoadminSession) => void;
  /** Called when the user picks the clearly labelled offline/demo preview. */
  onStartDemo: () => void;
}

/**
 * Login against `geoadmin_strapi` (`POST /api/auth/local`) only.
 * The Hono backend is never called from here.
 */
export function LoginScreen({ onSignedIn, onStartDemo }: LoginScreenProps) {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function submit(): Promise<void> {
    if (pending) return;
    if (identifier.trim().length === 0 || password.length === 0) {
      setError('Vui lòng nhập email/tên đăng nhập và mật khẩu.');
      return;
    }
    setPending(true);
    setError(null);
    try {
      const session = await loginWithGeoadmin(identifier.trim(), password);
      onSignedIn(session);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Đăng nhập thất bại.';
      setError(message);
    } finally {
      setPending(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.card}>
        <Text style={styles.title}>FamilyTree</Text>
        <Text style={styles.subtitle}>Đăng nhập bằng tài khoản GeoAdmin</Text>

        <Text style={styles.label}>Email hoặc tên đăng nhập</Text>
        <TextInput
          style={styles.input}
          value={identifier}
          onChangeText={setIdentifier}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          textContentType="username"
          editable={!pending}
          placeholder="you@example.com"
          placeholderTextColor="#8A94A6"
        />

        <Text style={styles.label}>Mật khẩu</Text>
        <TextInput
          style={styles.input}
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
          textContentType="password"
          editable={!pending}
          placeholder="••••••••"
          placeholderTextColor="#8A94A6"
          onSubmitEditing={() => {
            void submit();
          }}
        />

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Pressable
          style={[styles.button, pending ? styles.buttonDisabled : null]}
          onPress={() => {
            void submit();
          }}
          disabled={pending}
          accessibilityRole="button"
        >
          {pending ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.buttonText}>Đăng nhập</Text>
          )}
        </Pressable>

        <Text style={styles.hint}>geoadmin_strapi: {geoadminStrapiUrl()}</Text>

        <View style={styles.divider} />

        <Pressable
          style={styles.demoButton}
          onPress={onStartDemo}
          disabled={pending}
          accessibilityRole="button"
          accessibilityHint="Chỉ dùng khi không kết nối được geoadmin_strapi"
        >
          <Text style={styles.demoTitle}>Xem trước ngoại tuyến (demo)</Text>
          <Text style={styles.demoBody}>
            Chỉ dành cho phát triển cục bộ khi không kết nối được geoadmin_strapi. Không có JWT nên
            không gọi được FamilyTree backend.
          </Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F172A',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 22,
  },
  title: { fontSize: 26, fontWeight: '700', color: '#0F172A' },
  subtitle: { fontSize: 14, color: '#4A5568', marginTop: 4, marginBottom: 18 },
  label: { fontSize: 13, fontWeight: '600', color: '#2D3748', marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderColor: '#CBD5E0',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: '#0F172A',
    marginBottom: 14,
  },
  error: { color: '#C53030', fontSize: 13, marginBottom: 12 },
  button: {
    backgroundColor: '#1D4ED8',
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
  },
  buttonDisabled: { opacity: 0.6 },
  buttonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '600' },
  hint: { fontSize: 11, color: '#718096', marginTop: 10, textAlign: 'center' },
  divider: { height: 1, backgroundColor: '#E2E8F0', marginVertical: 18 },
  demoButton: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#A0AEC0',
    borderRadius: 10,
    padding: 12,
  },
  demoTitle: { fontSize: 14, fontWeight: '700', color: '#2D3748' },
  demoBody: { fontSize: 12, color: '#4A5568', marginTop: 4, lineHeight: 17 },
});
