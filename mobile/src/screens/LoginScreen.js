import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../constants/theme';
import { authApi } from '../services/authApi';

function FormInput({ label, value, onChangeText, placeholder, secureEntry, keyboardType, autoCapitalize, rightIcon }) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.inputWrapper}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.inputRow, focused && styles.inputFocused]}>
        <TextInput
          style={styles.textInput}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={COLORS.textSecondary}
          secureTextEntry={secureEntry}
          keyboardType={keyboardType ?? 'default'}
          autoCapitalize={autoCapitalize ?? 'none'}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
        />
        {rightIcon}
      </View>
    </View>
  );
}

export default function LoginScreen({ navigation }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const canSubmit = email.trim() && password.length >= 6;

  async function handleLogin() {
    if (!canSubmit || loading) return;
    setLoading(true);
    setError('');
    try {
      await authApi.login({ email: email.trim().toLowerCase(), password });
      navigation.replace('Main');
    } catch (e) {
      setError(e.message ?? 'Giriş başarısız.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        {/* Logo */}
        <View style={styles.logoArea}>
          <Text style={styles.logoIcon}>⚽</Text>
          <Text style={styles.logoText}>SKORIO</Text>
          <Text style={styles.logoSub}>Tahmin. Rekabet. Prestij.</Text>
        </View>

        {/* Kart */}
        <View style={styles.card}>
          <Text style={styles.title}>Giriş Yap</Text>

          {error ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          <FormInput
            label="E-posta"
            value={email}
            onChangeText={setEmail}
            placeholder="ornek@email.com"
            keyboardType="email-address"
          />

          <FormInput
            label="Şifre"
            value={password}
            onChangeText={setPassword}
            placeholder="••••••••"
            secureEntry={!showPassword}
            rightIcon={
              <TouchableOpacity onPress={() => setShowPassword(v => !v)} style={styles.eyeBtn}>
                <Ionicons
                  name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                  size={20}
                  color={COLORS.textSecondary}
                />
              </TouchableOpacity>
            }
          />

          <TouchableOpacity
            style={[styles.submitBtn, (!canSubmit || loading) && styles.submitDisabled]}
            onPress={handleLogin}
            disabled={!canSubmit || loading}
            activeOpacity={0.85}
          >
            {loading ? (
              <ActivityIndicator color="#0D1B2A" />
            ) : (
              <Text style={styles.submitText}>Giriş Yap</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.switchBtn}
            onPress={() => navigation.navigate('Register')}
          >
            <Text style={styles.switchText}>
              Hesabın yok mu?{' '}
              <Text style={styles.switchLink}>Kayıt ol</Text>
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: COLORS.bg },
  container: { flexGrow: 1, justifyContent: 'center', padding: 24 },

  logoArea: { alignItems: 'center', marginBottom: 32 },
  logoIcon: { fontSize: 48, marginBottom: 8 },
  logoText: { color: COLORS.teal, fontSize: 28, fontWeight: '800', letterSpacing: 6 },
  logoSub: { color: COLORS.textSecondary, fontSize: 13, marginTop: 4 },

  card: {
    backgroundColor: COLORS.card,
    borderRadius: 20,
    padding: 24,
    borderWidth: 1,
    borderColor: COLORS.borderDefault,
  },
  title: { color: COLORS.textPrimary, fontSize: 20, fontWeight: '700', marginBottom: 20 },

  errorBox: {
    backgroundColor: 'rgba(231,76,60,0.12)',
    borderRadius: 10,
    padding: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: 'rgba(231,76,60,0.3)',
  },
  errorText: { color: '#E74C3C', fontSize: 13 },

  inputWrapper: { marginBottom: 16 },
  label: { color: COLORS.textSecondary, fontSize: 12, fontWeight: '600', marginBottom: 6, letterSpacing: 0.5 },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.bg,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: COLORS.borderDefault,
    paddingHorizontal: 14,
  },
  inputFocused: { borderColor: COLORS.borderFocused },
  textInput: {
    flex: 1,
    color: COLORS.textPrimary,
    fontSize: 15,
    paddingVertical: 13,
  },
  eyeBtn: { paddingLeft: 8 },

  submitBtn: {
    backgroundColor: COLORS.teal,
    borderRadius: 14,
    paddingVertical: 15,
    alignItems: 'center',
    marginTop: 8,
  },
  submitDisabled: { opacity: 0.4 },
  submitText: { color: '#0D1B2A', fontSize: 16, fontWeight: '800', letterSpacing: 0.5 },

  switchBtn: { alignItems: 'center', marginTop: 20 },
  switchText: { color: COLORS.textSecondary, fontSize: 14 },
  switchLink: { color: COLORS.teal, fontWeight: '700' },
});
