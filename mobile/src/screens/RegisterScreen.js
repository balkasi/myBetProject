import React, { useState, useCallback, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
  Modal,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { authApi } from '../services/authApi';
import { COLORS, RADIUS, SPACING } from '../constants/theme';

// ── Validasyon ────────────────────────────────────────────────────────────────

function validate(form) {
  const errors = {};

  if (!form.firstName.trim()) {
    errors.firstName = 'Ad zorunludur.';
  }
  if (!form.lastName.trim()) {
    errors.lastName = 'Soyad zorunludur.';
  }
  if (!form.username.trim()) {
    errors.username = 'Kullanıcı adı zorunludur.';
  } else if (!/^[a-z0-9_]{3,20}$/.test(form.username.toLowerCase())) {
    errors.username = '3-20 karakter, yalnızca harf/rakam/alt çizgi.';
  }
  if (!form.email.trim()) {
    errors.email = 'E-posta zorunludur.';
  } else if (!/^\S+@\S+\.\S+$/.test(form.email)) {
    errors.email = 'Geçerli bir e-posta adresi girin.';
  }
  if (!form.phone.trim()) {
    errors.phone = 'Telefon numarası zorunludur.';
  } else if (!/^\d{10}$/.test(form.phone.replace(/\s/g, ''))) {
    errors.phone = '10 haneli numara girin (başında 0 olmadan).';
  }
  if (!form.password) {
    errors.password = 'Şifre zorunludur.';
  } else if (form.password.length < 8) {
    errors.password = 'Şifre en az 8 karakter olmalıdır.';
  }

  return errors;
}

// ── Yeniden kullanılabilir Input Bileşeni ─────────────────────────────────────

function FormInput({
  label,
  value,
  onChangeText,
  error,
  leftSlot,
  rightSlot,
  inputRef,
  onSubmitEditing,
  ...props
}) {
  const [focused, setFocused] = useState(false);

  const borderColor = error
    ? COLORS.borderError
    : focused
    ? COLORS.borderFocused
    : COLORS.borderDefault;

  return (
    <View style={inputStyles.wrapper}>
      <Text style={inputStyles.label}>{label}</Text>
      <View style={[inputStyles.row, { borderColor }]}>
        {leftSlot}
        <TextInput
          ref={inputRef}
          style={inputStyles.input}
          value={value}
          onChangeText={onChangeText}
          placeholderTextColor={COLORS.textSecondary}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onSubmitEditing={onSubmitEditing}
          returnKeyType="next"
          autoCapitalize="none"
          {...props}
        />
        {rightSlot}
      </View>
      {error ? <Text style={inputStyles.errorText}>{error}</Text> : null}
    </View>
  );
}

const inputStyles = StyleSheet.create({
  wrapper: { marginBottom: SPACING.md },
  label: {
    fontSize: 13,
    fontWeight: '500',
    color: COLORS.textSecondary,
    marginBottom: SPACING.xs,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.md,
    borderWidth: 1.5,
    paddingHorizontal: SPACING.md,
    height: 52,
  },
  input: {
    flex: 1,
    color: COLORS.textPrimary,
    fontSize: 15,
    paddingVertical: 0,
  },
  errorText: {
    fontSize: 12,
    color: COLORS.borderError,
    marginTop: 4,
    marginLeft: 2,
  },
});

// ── KVKK Modal ────────────────────────────────────────────────────────────────

function KvkkModal({ visible, onClose }) {
  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <SafeAreaView style={kvkkStyles.container}>
        <View style={kvkkStyles.header}>
          <Text style={kvkkStyles.title}>KVKK Aydınlatma Metni</Text>
          <TouchableOpacity onPress={onClose} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
            <Ionicons name="close" size={24} color={COLORS.textPrimary} />
          </TouchableOpacity>
        </View>
        <ScrollView style={kvkkStyles.body} showsVerticalScrollIndicator={false}>
          <Text style={kvkkStyles.text}>
            Skorio uygulaması kapsamında toplanan kişisel verileriniz (Ad, Soyad, E-posta, Telefon
            Numarası ve Kullanıcı Adı), 6698 sayılı Kişisel Verilerin Korunması Kanunu (KVKK)
            çerçevesinde işlenmektedir.{'\n\n'}
            <Text style={kvkkStyles.bold}>Veri Sorumlusu:{'\n'}</Text>
            Skorio Yazılım A.Ş.{'\n\n'}
            <Text style={kvkkStyles.bold}>Verilerinizin İşlenme Amaçları:{'\n'}</Text>
            • Kullanıcı hesabı oluşturma ve kimlik doğrulama{'\n'}
            • Uygulama içi rekabet ve puanlama hizmetleri{'\n'}
            • Yasal yükümlülüklerin yerine getirilmesi{'\n\n'}
            <Text style={kvkkStyles.bold}>Haklarınız:{'\n'}</Text>
            Kişisel verilerinize erişme, düzeltme, silme ve işlenmesine itiraz etme haklarına
            sahipsiniz. Talepleriniz için:{' '}
            <Text style={kvkkStyles.link}>kvkk@skorio.app</Text>
          </Text>
        </ScrollView>
        <View style={kvkkStyles.footer}>
          <TouchableOpacity style={kvkkStyles.closeBtn} onPress={onClose}>
            <Text style={kvkkStyles.closeBtnText}>Anladım, Kapat</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const kvkkStyles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: SPACING.lg,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderDefault,
  },
  title: { fontSize: 18, fontWeight: '600', color: COLORS.textPrimary },
  body: { flex: 1, padding: SPACING.lg },
  text: { fontSize: 14, color: COLORS.textSecondary, lineHeight: 22 },
  bold: { fontWeight: '700', color: COLORS.textPrimary },
  link: { color: COLORS.teal, textDecorationLine: 'underline' },
  footer: { padding: SPACING.lg },
  closeBtn: {
    backgroundColor: COLORS.teal,
    borderRadius: RADIUS.md,
    paddingVertical: 14,
    alignItems: 'center',
  },
  closeBtnText: { color: COLORS.bg, fontSize: 15, fontWeight: '700' },
});

// ── Ana Ekran ─────────────────────────────────────────────────────────────────

export default function RegisterScreen({ navigation }) {
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    username: '',
    email: '',
    phone: '',
    password: '',
  });
  const [errors, setErrors] = useState({});
  const [showPassword, setShowPassword] = useState(false);
  const [kvkkAccepted, setKvkkAccepted] = useState(false);
  const [kvkkModalVisible, setKvkkModalVisible] = useState(false);
  const [loading, setLoading] = useState(false);

  // Input ref'leri — "next" ile bir sonraki alana geçiş
  const lastNameRef = useRef(null);
  const usernameRef = useRef(null);
  const emailRef = useRef(null);
  const phoneRef = useRef(null);
  const passwordRef = useRef(null);

  const updateField = useCallback((field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    // Yazarken o alanın hatasını temizle
    setErrors((prev) => (prev[field] ? { ...prev, [field]: undefined } : prev));
  }, []);

  const isFormFilled =
    form.firstName.trim() &&
    form.lastName.trim() &&
    form.username.trim() &&
    form.email.trim() &&
    form.phone.trim() &&
    form.password;

  const canSubmit = Boolean(isFormFilled) && kvkkAccepted && !loading;

  const handleRegister = async () => {
    const validationErrors = validate(form);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setLoading(true);
    try {
      await authApi.register({
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        username: form.username.trim().toLowerCase(),
        email: form.email.trim().toLowerCase(),
        phone: `+90${form.phone.replace(/\s/g, '')}`,
        password: form.password,
        kvkkVersion: 'v1.0',
      });

      // Başarılı kayıt — ana ekrana geç
      navigation.replace('Main');
    } catch (err) {
      if (err.message.includes('kullanıcı adı')) {
        setErrors((prev) => ({ ...prev, username: err.message }));
      } else if (err.message.includes('e-posta')) {
        setErrors((prev) => ({ ...prev, email: err.message }));
      } else {
        Alert.alert('Kayıt Hatası', err.message);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KvkkModal
        visible={kvkkModalVisible}
        onClose={() => setKvkkModalVisible(false)}
      />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* ── Logo Bölümü ──────────────────────────────────────────── */}
          <View style={styles.logoSection}>
            <View style={styles.logoMark}>
              <Ionicons name="football" size={32} color={COLORS.teal} />
            </View>
            <Text style={styles.logoText}>SKORIO</Text>
            <Text style={styles.tagline}>Tahmin et. Prestij kazan.</Text>
          </View>

          {/* ── Form Bölümü ──────────────────────────────────────────── */}
          <View style={styles.formCard}>
            <Text style={styles.formTitle}>HESAP OLUŞTUR</Text>

            {/* Ad */}
            <FormInput
              label="Ad"
              placeholder="Ahmet"
              value={form.firstName}
              onChangeText={(v) => updateField('firstName', v)}
              error={errors.firstName}
              autoCapitalize="words"
              onSubmitEditing={() => lastNameRef.current?.focus()}
            />

            {/* Soyad */}
            <FormInput
              label="Soyad"
              placeholder="Yılmaz"
              value={form.lastName}
              onChangeText={(v) => updateField('lastName', v)}
              error={errors.lastName}
              autoCapitalize="words"
              inputRef={lastNameRef}
              onSubmitEditing={() => usernameRef.current?.focus()}
            />

            {/* Kullanıcı Adı */}
            <View>
              <FormInput
                label="Kullanıcı Adı"
                placeholder="goalprophet"
                value={form.username}
                onChangeText={(v) => updateField('username', v.toLowerCase())}
                error={errors.username}
                inputRef={usernameRef}
                onSubmitEditing={() => emailRef.current?.focus()}
                leftSlot={
                  <Text style={styles.atSign}>@</Text>
                }
              />
              {/* Canlı önizleme */}
              {form.username.length > 0 && !errors.username && (
                <View style={styles.usernamePreview}>
                  <Ionicons name="person-circle-outline" size={14} color={COLORS.amber} />
                  <Text style={styles.usernamePreviewText}>
                    Sıralamada{' '}
                    <Text style={styles.usernamePreviewHandle}>
                      @{form.username}
                    </Text>{' '}
                    olarak görüneceksin.
                  </Text>
                </View>
              )}
            </View>

            {/* E-posta */}
            <FormInput
              label="E-posta"
              placeholder="ornek@email.com"
              value={form.email}
              onChangeText={(v) => updateField('email', v)}
              error={errors.email}
              keyboardType="email-address"
              inputRef={emailRef}
              onSubmitEditing={() => phoneRef.current?.focus()}
            />

            {/* Telefon — +90 sabit prefix */}
            <View style={inputStyles.wrapper}>
              <Text style={inputStyles.label}>Telefon</Text>
              <View
                style={[
                  inputStyles.row,
                  {
                    borderColor: errors.phone
                      ? COLORS.borderError
                      : COLORS.borderDefault,
                  },
                ]}
              >
                <View style={styles.phonePrefix}>
                  <Text style={styles.phonePrefixText}>🇹🇷  +90</Text>
                </View>
                <View style={styles.phoneDivider} />
                <TextInput
                  ref={phoneRef}
                  style={[inputStyles.input, { paddingLeft: SPACING.sm }]}
                  placeholder="5XX XXX XX XX"
                  placeholderTextColor={COLORS.textSecondary}
                  value={form.phone}
                  onChangeText={(v) => updateField('phone', v.replace(/\D/g, ''))}
                  keyboardType="phone-pad"
                  maxLength={10}
                  returnKeyType="next"
                  onSubmitEditing={() => passwordRef.current?.focus()}
                />
              </View>
              {errors.phone ? (
                <Text style={inputStyles.errorText}>{errors.phone}</Text>
              ) : null}
            </View>

            {/* Şifre — göz ikonu */}
            <FormInput
              label="Şifre"
              placeholder="En az 8 karakter"
              value={form.password}
              onChangeText={(v) => updateField('password', v)}
              error={errors.password}
              secureTextEntry={!showPassword}
              inputRef={passwordRef}
              returnKeyType="done"
              onSubmitEditing={canSubmit ? handleRegister : undefined}
              rightSlot={
                <TouchableOpacity
                  onPress={() => setShowPassword((s) => !s)}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  <Ionicons
                    name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                    size={20}
                    color={COLORS.textSecondary}
                  />
                </TouchableOpacity>
              }
            />

            {/* ── KVKK Onay ────────────────────────────────────────── */}
            <TouchableOpacity
              style={styles.kvkkRow}
              onPress={() => setKvkkAccepted((v) => !v)}
              activeOpacity={0.7}
            >
              <View style={[styles.checkbox, kvkkAccepted && styles.checkboxActive]}>
                {kvkkAccepted && (
                  <Ionicons name="checkmark" size={13} color={COLORS.bg} />
                )}
              </View>
              <Text style={styles.kvkkText}>
                <Text
                  style={styles.kvkkLink}
                  onPress={(e) => {
                    e.stopPropagation?.();
                    setKvkkModalVisible(true);
                  }}
                >
                  KVKK Aydınlatma Metni
                </Text>
                {'\'ni okudum ve onaylıyorum.'}
              </Text>
            </TouchableOpacity>

            {/* ── CTA Butonu ───────────────────────────────────────── */}
            <TouchableOpacity
              style={[styles.cta, !canSubmit && styles.ctaDisabled]}
              onPress={handleRegister}
              disabled={!canSubmit}
              activeOpacity={0.85}
            >
              {loading ? (
                <ActivityIndicator color={COLORS.bg} size="small" />
              ) : (
                <Text style={[styles.ctaText, !canSubmit && styles.ctaTextDisabled]}>
                  HESAP OLUŞTUR
                </Text>
              )}
            </TouchableOpacity>

            {/* ── Giriş Yap Linki ──────────────────────────────────── */}
            <View style={styles.loginRow}>
              <Text style={styles.loginText}>Zaten hesabın var mı? </Text>
              <TouchableOpacity onPress={() => navigation.navigate('Login')}>
                <Text style={styles.loginLink}>Giriş Yap</Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// ── StyleSheet ────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  scroll: {
    flexGrow: 1,
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.xl,
  },

  // Logo
  logoSection: {
    alignItems: 'center',
    paddingTop: SPACING.xl,
    paddingBottom: SPACING.lg,
  },
  logoMark: {
    width: 64,
    height: 64,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.card,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SPACING.sm,
    borderWidth: 1.5,
    borderColor: COLORS.teal,
  },
  logoText: {
    fontSize: 28,
    fontWeight: '700',
    color: COLORS.textPrimary,
    letterSpacing: 4,
  },
  tagline: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 4,
    letterSpacing: 0.5,
  },

  // Form card
  formCard: {
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.borderDefault,
  },
  formTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textSecondary,
    letterSpacing: 2,
    marginBottom: SPACING.lg,
  },

  // Kullanıcı adı
  atSign: {
    color: COLORS.teal,
    fontSize: 16,
    fontWeight: '600',
    marginRight: 2,
  },
  usernamePreview: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: -SPACING.sm,
    marginBottom: SPACING.sm,
    marginLeft: 2,
  },
  usernamePreviewText: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  usernamePreviewHandle: {
    color: COLORS.amber,
    fontWeight: '600',
  },

  // Telefon
  phonePrefix: {
    marginRight: 2,
  },
  phonePrefixText: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '500',
  },
  phoneDivider: {
    width: 1,
    height: 20,
    backgroundColor: COLORS.borderDefault,
    marginHorizontal: SPACING.sm,
  },

  // KVKK
  kvkkRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACING.sm,
    marginTop: SPACING.sm,
    marginBottom: SPACING.lg,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: RADIUS.sm - 2,
    borderWidth: 1.5,
    borderColor: COLORS.textSecondary,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 1,
    flexShrink: 0,
  },
  checkboxActive: {
    backgroundColor: COLORS.teal,
    borderColor: COLORS.teal,
  },
  kvkkText: {
    flex: 1,
    fontSize: 13,
    color: COLORS.textSecondary,
    lineHeight: 20,
  },
  kvkkLink: {
    color: COLORS.teal,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },

  // CTA Butonu
  cta: {
    backgroundColor: COLORS.teal,
    borderRadius: RADIUS.md,
    height: 52,
    justifyContent: 'center',
    alignItems: 'center',
  },
  ctaDisabled: {
    backgroundColor: COLORS.locked,
  },
  ctaText: {
    color: COLORS.bg,
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 1.5,
  },
  ctaTextDisabled: {
    color: COLORS.textSecondary,
  },

  // Giriş yap satırı
  loginRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: SPACING.lg,
  },
  loginText: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  loginLink: {
    fontSize: 13,
    color: COLORS.teal,
    fontWeight: '600',
  },
});
