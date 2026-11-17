import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Pressable,
  Animated,
  TextInput,
  ActivityIndicator,
  BackHandler,
  useWindowDimensions,
} from 'react-native';
import * as Location from 'expo-location';
import { StatusBar } from 'expo-status-bar';
import { Icon } from '@/components/ui/icons';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/hooks/useTheme';
import { useStatesList, useDistrictsList, useCitiesList } from '@/hooks/useApi';
import { isStateSupportedForLocations } from '@/services/api/location';
import { usersApi } from '@/services/api/users';
import { SelectListSkeleton } from '@/components/ui/SkeletonScreens';
import { useAuthStore } from '@/store/authStore';
import { useAppAlert } from '@/components/AppAlert';
import { getUserFacingError } from '@/services/api/client';

// ═══════════════════════════════════════════════════════════════════════════
// CONSTANTS & TYPES
// ═══════════════════════════════════════════════════════════════════════════

const HORIZONTAL_PADDING = 20;
const CARD_GAP = 12;
const CARD_HEIGHT = 120;

export type LocationStep = 'state' | 'district' | 'city';

// ═══════════════════════════════════════════════════════════════════════════
// LOCATION CARD
// ═══════════════════════════════════════════════════════════════════════════

interface LocationCardProps {
  name: string;
  code: string;
  isSelected: boolean;
  onPress: () => void;
  cardWidth: number;
}

function LocationCard({
  name,
  code,
  isSelected,
  onPress,
  cardWidth,
}: LocationCardProps) {
  const { colors, isDark } = useTheme();
  const scale = useRef(new Animated.Value(1)).current;

  return (
    <Pressable
      onPressIn={() =>
        Animated.spring(scale, {
          toValue: 0.94,
          useNativeDriver: true,
          tension: 180,
          friction: 12,
        }).start()
      }
      onPressOut={() =>
        Animated.spring(scale, {
          toValue: 1,
          useNativeDriver: true,
          tension: 180,
          friction: 12,
        }).start()
      }
      onPress={onPress}
      style={{ width: cardWidth, height: CARD_HEIGHT }}
    >
      <Animated.View
        style={[
          styles.card,
          {
            backgroundColor: isSelected
              ? isDark
                ? '#2A2A4D'
                : '#E6E7FB'
              : colors.card,
            borderColor: isSelected ? colors.primary : colors.border,
            shadowOpacity: isSelected ? 0.15 : 0.06,
            elevation: isSelected ? 3 : 2,
            transform: [{ scale }],
          },
        ]}
      >
        {isSelected && (
          <View style={styles.checkBadge}>
            <Icon name="checkmark-circle" size={20} color={colors.primary} />
          </View>
        )}
        <View
          style={[
            styles.codeCircle,
            {
              backgroundColor: isSelected
                ? colors.primary
                : isDark
                  ? '#2A2A3C'
                  : '#F1F5F9',
              borderColor: isSelected ? colors.primary : colors.border,
            },
          ]}
        >
          <Text
            style={[
              styles.codeText,
              { color: isSelected ? '#FFFFFF' : colors.primary },
            ]}
          >
            {code}
          </Text>
        </View>
        <Text
          style={[
            styles.cardName,
            {
              color: isSelected ? colors.primary : colors.text,
              fontFamily: isSelected ? 'Poppins_700Bold' : 'Poppins_500Medium',
              fontWeight: isSelected ? '700' : '500',
            },
          ]}
          numberOfLines={2}
        >
          {name}
        </Text>
      </Animated.View>
    </Pressable>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// SECTION DIVIDER
// ═══════════════════════════════════════════════════════════════════════════

function SectionDivider({
  title,
  colors,
}: {
  title: string;
  colors: any;
}) {
  return (
    <View style={sectionStyles.container}>
      <View style={[sectionStyles.line, { backgroundColor: colors.border }]} />
      <View
        style={[
          sectionStyles.labelContainer,
          { backgroundColor: colors.primaryLight, borderColor: colors.primary },
        ]}
      >
        <Text style={[sectionStyles.labelText, { color: colors.primary }]}>
          {title}
        </Text>
      </View>
      <View style={[sectionStyles.line, { backgroundColor: colors.border }]} />
    </View>
  );
}

const sectionStyles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    marginTop: 8,
    gap: 10,
  },
  line: {
    flex: 1,
    height: 1.5,
  },
  labelContainer: {
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: 9999,
    borderWidth: 1.5,
  },
  labelText: {
    fontSize: 11,
    fontWeight: '700',
    fontFamily: 'Poppins_700Bold',
    letterSpacing: 1.2,
  },
});

// ═══════════════════════════════════════════════════════════════════════════
// MAIN SCREEN
// ═══════════════════════════════════════════════════════════════════════════

export default function SettingsLocationScreen() {
  const { colors, isDark, scheme: colorScheme } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width: screenWidth } = useWindowDimensions();
  const { alert, AlertComponent } = useAppAlert();

  const fetchPreferences = useAuthStore((state) => state.fetchPreferences);
  const updateCachedPreferences = useAuthStore((state) => state.updateCachedPreferences);
  const updateProfileLocal = useAuthStore((state) => state.updateProfileLocal);
  const cachedPreferences = useAuthStore((state) => state.cachedPreferences);

  // ─── Step Flow State ───────────────────────────────────────────────────
  const [currentStep, setCurrentStep] = useState<LocationStep>('state');

  // ─── API Data ──────────────────────────────────────────────────────────
  const { data: statesList = [], isLoading: isLoadingStates } = useStatesList();

  // ─── Selections ────────────────────────────────────────────────────────
  const [selectedStateId, setSelectedStateId] = useState<number | null>(null);
  const [selectedDistrictId, setSelectedDistrictId] = useState<number | null>(null);
  const [selectedCityId, setSelectedCityId] = useState<number | null>(null);

  const [initialStateId, setInitialStateId] = useState<number | null>(null);
  const [initialDistrictId, setInitialDistrictId] = useState<number | null>(null);
  const [initialCityId, setInitialCityId] = useState<number | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [isLoadingPreferences, setIsLoadingPreferences] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  // ─── Derived IDs for hooks ────────────────────────────────────────────
  const frontendStateId = useMemo(() => {
    return statesList.find((s) => s.backendId === selectedStateId)?.id ?? null;
  }, [statesList, selectedStateId]);

  const { data: districtsList = [], isLoading: isLoadingDistricts } = useDistrictsList(frontendStateId);

  const frontendDistrictId = useMemo(() => {
    if (!selectedDistrictId) return null;
    return districtsList.find((d) => d.backendId === selectedDistrictId)?.id ?? String(selectedDistrictId);
  }, [districtsList, selectedDistrictId]);

  const { data: citiesList = [], isLoading: isLoadingCities } = useCitiesList(frontendDistrictId);

  // Matched Entities
  const selectedState = useMemo(() => {
    return statesList.find((s) => s.backendId === selectedStateId);
  }, [statesList, selectedStateId]);

  const selectedDistrict = useMemo(() => {
    return districtsList.find((d) => d.backendId === selectedDistrictId);
  }, [districtsList, selectedDistrictId]);

  const selectedCity = useMemo(() => {
    return citiesList.find((c) => c.backendId === selectedCityId);
  }, [citiesList, selectedCityId]);

  const hasCitiesAvailable = citiesList.length > 0;

  // Whether the selected state has districts available
  const stateHasDistricts = useMemo(() => {
    if (!selectedStateId) return false;
    return isStateSupportedForLocations(selectedStateId) || districtsList.length > 0;
  }, [selectedStateId, districtsList.length]);

  // If selected state has no districts, automatically stay on / return to 'state' step
  useEffect(() => {
    if (selectedStateId && !stateHasDistricts && currentStep !== 'state') {
      setCurrentStep('state');
    }
  }, [selectedStateId, stateHasDistricts, currentStep]);

  // ─── Card Width ────────────────────────────────────────────────────────
  const cardWidth = (screenWidth - HORIZONTAL_PADDING * 2 - CARD_GAP) / 2;

  // ─── Animations ───────────────────────────────────────────────────────
  const saveScale = useRef(new Animated.Value(1)).current;
  const gpsScale = useRef(new Animated.Value(1)).current;
  const searchBorderAnim = useRef(new Animated.Value(0)).current;

  // ─── Load Preferences ─────────────────────────────────────────────────
  useEffect(() => {
    const loadPreferences = async () => {
      try {
        const prefs = cachedPreferences ?? (await fetchPreferences());

        setSelectedStateId(prefs.state_id ?? null);
        setSelectedDistrictId(prefs.district_id ?? null);
        setSelectedCityId(prefs.city_id ?? null);

        setInitialStateId(prefs.state_id ?? null);
        setInitialDistrictId(prefs.district_id ?? null);
        setInitialCityId(prefs.city_id ?? null);
      } catch (error) {
        console.error('[SettingsLocation] Failed to load preferences:', error);
        alert('Error', 'Failed to load preferences. Please try again.');
      } finally {
        setIsLoadingPreferences(false);
      }
    };

    if (!isLoadingStates) {
      loadPreferences();
    }
  }, [isLoadingStates, cachedPreferences, fetchPreferences, alert]);

  // ─── Android Back Handler ──────────────────────────────────────────────
  const handleBack = () => {
    if (currentStep === 'city') {
      setSearchQuery('');
      setCurrentStep('district');
    } else if (currentStep === 'district') {
      setSearchQuery('');
      setCurrentStep('state');
    } else {
      if (router.canGoBack()) {
        router.back();
      } else {
        router.push('/(tabs)/settings');
      }
    }
  };

  useEffect(() => {
    const onBackPress = () => {
      if (currentStep === 'city') {
        setSearchQuery('');
        setCurrentStep('district');
        return true;
      }
      if (currentStep === 'district') {
        setSearchQuery('');
        setCurrentStep('state');
        return true;
      }
      return false;
    };

    const subscription = BackHandler.addEventListener('hardwareBackPress', onBackPress);
    return () => subscription.remove();
  }, [currentStep]);

  // ─── Selection Handlers ───────────────────────────────────────────────
  const handleSelectState = (stateBackendId: number) => {
    setSelectedStateId(stateBackendId);
    setSelectedDistrictId(null);
    setSelectedCityId(null);

    const hasDistricts = isStateSupportedForLocations(stateBackendId);
    if (hasDistricts) {
      setTimeout(() => {
        setSearchQuery('');
        setCurrentStep('district');
      }, 120);
    } else {
      // If there is no district, no selection for district, save state directly
      setSearchQuery('');
      setCurrentStep('state');
    }
  };

  const handleSelectDistrict = (districtBackendId: number) => {
    if (districtBackendId !== selectedDistrictId) {
      setSelectedDistrictId(districtBackendId);
      setSelectedCityId(null);
    }
  };

  const handleSelectCity = (cityBackendId: number | null) => {
    setSelectedCityId(cityBackendId);
  };

  // ─── Search border animation ──────────────────────────────────────────
  const searchBorderColor = searchBorderAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [colors.border, colors.primary],
  });

  // ─── GPS Handler ──────────────────────────────────────────────────────
  const handleUseCurrentLocation = async () => {
    if (isLocating) return;
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        alert(
          'Permission Denied',
          'We need location access to find your current state.'
        );
        return;
      }
      setIsLocating(true);

      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const { latitude, longitude } = location.coords;
      const reverseGeocoded = await Location.reverseGeocodeAsync({
        latitude,
        longitude,
      });

      if (reverseGeocoded && reverseGeocoded.length > 0) {
        const address = reverseGeocoded[0];
        const stateName = address.region || '';

        const matchedState = statesList.find(
          (s) =>
            s.name.toLowerCase().includes(stateName.toLowerCase()) ||
            stateName.toLowerCase().includes(s.name.toLowerCase())
        );

        if (matchedState) {
          setSelectedStateId(matchedState.backendId);
          setSelectedDistrictId(null);
          setSelectedCityId(null);
          setSearchQuery('');
          const hasDistricts = isStateSupportedForLocations(matchedState.backendId);
          if (hasDistricts) {
            setCurrentStep('district');
            alert('State Detected', `Detected ${matchedState.name}. Please select your district.`);
          } else {
            setCurrentStep('state');
            alert('State Detected', `Detected ${matchedState.name}. Tap Save Location to update.`);
          }
        } else {
          const telangana = statesList.find((s) => s.id === 'ts');
          if (telangana) {
            setSelectedStateId(telangana.backendId);
            setSelectedDistrictId(null);
            setSelectedCityId(null);
            setCurrentStep('district');
          }
          alert(
            'Location Detected',
            `Detected: ${stateName || 'Unknown'}. Defaulting to Telangana. Please select your district.`
          );
        }
      }
    } catch {
      alert(
        'Location Error',
        'Could not fetch your location. Please select manually.'
      );
    } finally {
      setIsLocating(false);
    }
  };

  // ─── Save Handler ─────────────────────────────────────────────────────
  const handleSave = async (overrideCityId?: number | null) => {
    const finalDistrictId = stateHasDistricts ? selectedDistrictId : null;
    const finalCityId = stateHasDistricts
      ? (overrideCityId !== undefined ? overrideCityId : selectedCityId)
      : null;

    const hasChanges =
      selectedStateId !== initialStateId ||
      finalDistrictId !== initialDistrictId ||
      finalCityId !== initialCityId;

    if (!hasChanges) {
      router.push('/(tabs)/settings');
      return;
    }

    if (!selectedStateId) {
      alert('Error', 'Please select a state');
      return;
    }

    const prefs = cachedPreferences;
    if (!prefs) {
      alert('Error', 'Preferences not loaded. Please try again.');
      return;
    }

    setIsSaving(true);

    try {
      const validCategoryIds: number[] =
        Array.isArray(prefs.category_ids) && prefs.category_ids.length > 0
          ? prefs.category_ids
          : Array.isArray(prefs.categories) && prefs.categories.length > 0
            ? prefs.categories.map((c: any) => c.id ?? c.category_id).filter(Boolean)
            : [1, 2, 3, 4];

      const [updatedPrefs] = await Promise.all([
        usersApi.updatePreferences({
          language_id: prefs.language_id ?? 1,
          state_id: selectedStateId,
          district_id: finalDistrictId,
          city_id: finalCityId,
          category_ids: validCategoryIds,
        }),
        usersApi.updateMe({
          state_id: selectedStateId,
          district_id: finalDistrictId,
          city_id: finalCityId,
        }).catch((e) => {
          console.warn('[settings-location] updateMe non-fatal:', e);
          return null;
        }),
      ]);

      if (updatedPrefs) {
        updateCachedPreferences(updatedPrefs);
      }

      updateCachedPreferences({
        state_id: selectedStateId,
        state_name: selectedState?.name ?? null,
        district_id: finalDistrictId,
        district_name: finalDistrictId ? (selectedDistrict?.name ?? null) : null,
        city_id: finalCityId,
        city_name: finalCityId ? (selectedCity?.name ?? null) : null,
      });

      updateProfileLocal({
        state_id: selectedStateId,
        state_name: selectedState?.name ?? null,
        state: selectedState?.name ?? null,
        district_id: finalDistrictId,
        district_name: finalDistrictId ? (selectedDistrict?.name ?? null) : null,
        district: finalDistrictId ? (selectedDistrict?.name ?? null) : null,
        city_id: finalCityId,
        city_name: finalCityId ? (selectedCity?.name ?? null) : null,
      });

      alert('Success', 'Location updated successfully!', [
        { text: 'OK', onPress: () => router.push('/(tabs)/settings') },
      ]);
    } catch (error: any) {
      alert('Error', getUserFacingError(error, 'Failed to update location.'));
    } finally {
      setIsSaving(false);
    }
  };

  // ─── Filtered Lists ───────────────────────────────────────────────────
  const filteredStates = useMemo(() => {
    if (!searchQuery.trim()) return statesList;
    const q = searchQuery.toLowerCase();
    return statesList.filter(
      (s) => s.name.toLowerCase().includes(q) || s.code.toLowerCase().includes(q)
    );
  }, [statesList, searchQuery]);

  const filteredDistricts = useMemo(() => {
    if (!searchQuery.trim()) return districtsList;
    const q = searchQuery.toLowerCase();
    return districtsList.filter(
      (d) => d.name.toLowerCase().includes(q) || (d.code && d.code.toLowerCase().includes(q))
    );
  }, [districtsList, searchQuery]);

  const filteredCities = useMemo(() => {
    if (!searchQuery.trim()) return citiesList;
    const q = searchQuery.toLowerCase();
    return citiesList.filter((c) => c.name.toLowerCase().includes(q));
  }, [citiesList, searchQuery]);

  // ─── Render Grid Helper ───────────────────────────────────────────────
  const renderGridRows = (
    items: { backendId: number; name: string; code?: string }[],
    selectedId: number | null,
    onSelect: (id: number) => void
  ) => {
    const rows = [];
    for (let i = 0; i < items.length; i += 2) {
      const left = items[i];
      const right = items[i + 1];
      rows.push(
        <View key={`row-${i}`} style={styles.gridRow}>
          <LocationCard
            name={left.name}
            code={left.code ?? left.name.substring(0, 3).toUpperCase()}
            isSelected={selectedId === left.backendId}
            onPress={() => onSelect(left.backendId)}
            cardWidth={cardWidth}
          />
          {right ? (
            <LocationCard
              name={right.name}
              code={right.code ?? right.name.substring(0, 3).toUpperCase()}
              isSelected={selectedId === right.backendId}
              onPress={() => onSelect(right.backendId)}
              cardWidth={cardWidth}
            />
          ) : (
            <View style={{ width: cardWidth }} />
          )}
        </View>
      );
    }
    return rows;
  };

  // ─── Loading ──────────────────────────────────────────────────────────
  if (isLoadingStates || isLoadingPreferences) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: colors.background,
          justifyContent: 'center',
          alignItems: 'center',
        }}
      >
        <SelectListSkeleton colorScheme={colorScheme ?? 'light'} />
      </View>
    );
  }

  // ─── Render ───────────────────────────────────────────────────────────
  return (
    <View
      style={[
        styles.container,
        { backgroundColor: colors.background, paddingTop: insets.top },
      ]}
    >
      <StatusBar style={colorScheme === 'dark' ? 'light' : 'dark'} />

      <View
        style={[
          styles.purpleBlur,
          {
            backgroundColor:
              colorScheme === 'dark'
                ? 'rgba(70, 72, 212, 0.12)'
                : 'rgba(70, 72, 212, 0.04)',
          },
        ]}
      />
      <View
        style={[
          styles.tealBlur,
          {
            backgroundColor:
              colorScheme === 'dark'
                ? 'rgba(0, 106, 97, 0.12)'
                : 'rgba(0, 106, 97, 0.04)',
          },
        ]}
      />

      {/* Header */}
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <TouchableOpacity
          style={[
            styles.headerLeftButton,
            { backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(70, 72, 212, 0.06)' },
          ]}
          onPress={handleBack}
          activeOpacity={0.7}
          accessibilityLabel="Go back"
        >
          <Icon name="arrow-back" size={22} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text }]}>
          {currentStep === 'state'
            ? 'Select State'
            : currentStep === 'district'
              ? 'Select District'
              : 'Select City'}
        </Text>
        <View style={styles.headerSpacer} />
      </View>

      {/* ─── STEPPER BAR (Breadcrumb indicator) ─── */}
      <View style={[styles.stepperContainer, { borderBottomColor: colors.border, backgroundColor: isDark ? '#13141F' : '#FAFAFF' }]}>
        {/* Step 1: State */}
        <TouchableOpacity
          style={[
            styles.stepItem,
            currentStep === 'state' && {
              backgroundColor: isDark ? 'rgba(70, 72, 212, 0.25)' : 'rgba(70, 72, 212, 0.1)',
              borderColor: colors.primary,
            },
          ]}
          onPress={() => {
            setSearchQuery('');
            setCurrentStep('state');
          }}
          activeOpacity={0.7}
        >
          <View
            style={[
              styles.stepBadge,
              {
                backgroundColor:
                  currentStep === 'state' || selectedStateId
                    ? colors.primary
                    : isDark ? '#33354D' : '#D1D5DB',
              },
            ]}
          >
            {selectedStateId && currentStep !== 'state' ? (
              <Icon name="checkmark" size={12} color="#FFF" />
            ) : (
              <Text style={styles.stepBadgeText}>1</Text>
            )}
          </View>
          <Text
            style={[
              styles.stepText,
              {
                color: currentStep === 'state' ? colors.primary : colors.textSecondary,
                fontFamily: currentStep === 'state' ? 'Poppins_600SemiBold' : 'Poppins_500Medium',
              },
            ]}
            numberOfLines={1}
          >
            {selectedState ? (selectedState.code || selectedState.name) : 'State'}
          </Text>
        </TouchableOpacity>

        {/* Step 2: District (only if state has districts) */}
        {stateHasDistricts && (
          <>
            <Icon name="chevron-forward" size={14} color={colors.textTertiary} />

            <TouchableOpacity
              style={[
                styles.stepItem,
                currentStep === 'district' && {
                  backgroundColor: isDark ? 'rgba(70, 72, 212, 0.25)' : 'rgba(70, 72, 212, 0.1)',
                  borderColor: colors.primary,
                },
                !selectedStateId && { opacity: 0.4 },
              ]}
              disabled={!selectedStateId}
              onPress={() => {
                if (selectedStateId) {
                  setSearchQuery('');
                  setCurrentStep('district');
                }
              }}
              activeOpacity={0.7}
            >
              <View
                style={[
                  styles.stepBadge,
                  {
                    backgroundColor:
                      currentStep === 'district' || selectedDistrictId
                        ? colors.primary
                        : isDark ? '#33354D' : '#D1D5DB',
                  },
                ]}
              >
                {selectedDistrictId && currentStep !== 'district' ? (
                  <Icon name="checkmark" size={12} color="#FFF" />
                ) : (
                  <Text style={styles.stepBadgeText}>2</Text>
                )}
              </View>
              <Text
                style={[
                  styles.stepText,
                  {
                    color: currentStep === 'district' ? colors.primary : colors.textSecondary,
                    fontFamily: currentStep === 'district' ? 'Poppins_600SemiBold' : 'Poppins_500Medium',
                  },
                ]}
                numberOfLines={1}
              >
                {selectedDistrict ? selectedDistrict.name : 'District'}
              </Text>
            </TouchableOpacity>
          </>
        )}

        {/* Step 3: City (if state has districts and cities available) */}
        {stateHasDistricts && hasCitiesAvailable && (
          <>
            <Icon name="chevron-forward" size={14} color={colors.textTertiary} />

            <TouchableOpacity
              style={[
                styles.stepItem,
                currentStep === 'city' && {
                  backgroundColor: isDark ? 'rgba(70, 72, 212, 0.25)' : 'rgba(70, 72, 212, 0.1)',
                  borderColor: colors.primary,
                },
                !selectedDistrictId && { opacity: 0.4 },
              ]}
              disabled={!selectedDistrictId}
              onPress={() => {
                if (selectedDistrictId) {
                  setSearchQuery('');
                  setCurrentStep('city');
                }
              }}
              activeOpacity={0.7}
            >
              <View
                style={[
                  styles.stepBadge,
                  {
                    backgroundColor:
                      currentStep === 'city' || selectedCityId
                        ? colors.primary
                        : isDark ? '#33354D' : '#D1D5DB',
                  },
                ]}
              >
                {selectedCityId && currentStep !== 'city' ? (
                  <Icon name="checkmark" size={12} color="#FFF" />
                ) : (
                  <Text style={styles.stepBadgeText}>3</Text>
                )}
              </View>
              <Text
                style={[
                  styles.stepText,
                  {
                    color: currentStep === 'city' ? colors.primary : colors.textSecondary,
                    fontFamily: currentStep === 'city' ? 'Poppins_600SemiBold' : 'Poppins_500Medium',
                  },
                ]}
                numberOfLines={1}
              >
                {selectedCity ? selectedCity.name : selectedCityId === null ? 'All' : 'City'}
              </Text>
            </TouchableOpacity>
          </>
        )}
      </View>

      {/* Context banner for Step 2 and Step 3 */}
      {currentStep === 'district' && selectedState && (
        <View
          style={[
            styles.contextBanner,
            {
              backgroundColor: isDark ? '#1E1F30' : '#EEF0FB',
              borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(70,72,212,0.15)',
            },
          ]}
        >
          <View style={styles.contextTextGroup}>
            <Text style={[styles.contextSubtitle, { color: colors.textTertiary }]}>Selected State</Text>
            <Text style={[styles.contextTitle, { color: colors.text }]}>{selectedState.name}</Text>
          </View>
          <TouchableOpacity
            style={[styles.changePill, { backgroundColor: isDark ? 'rgba(70,72,212,0.3)' : 'rgba(70,72,212,0.12)' }]}
            onPress={() => {
              setSearchQuery('');
              setCurrentStep('state');
            }}
          >
            <Text style={[styles.changePillText, { color: colors.primary }]}>Change State</Text>
          </TouchableOpacity>
        </View>
      )}

      {currentStep === 'city' && selectedDistrict && (
        <View
          style={[
            styles.contextBanner,
            {
              backgroundColor: isDark ? '#1E1F30' : '#EEF0FB',
              borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(70,72,212,0.15)',
            },
          ]}
        >
          <View style={styles.contextTextGroup}>
            <Text style={[styles.contextSubtitle, { color: colors.textTertiary }]}>Selected District</Text>
            <Text style={[styles.contextTitle, { color: colors.text }]}>
              {selectedState?.name} › {selectedDistrict.name}
            </Text>
          </View>
          <TouchableOpacity
            style={[styles.changePill, { backgroundColor: isDark ? 'rgba(70,72,212,0.3)' : 'rgba(70,72,212,0.12)' }]}
            onPress={() => {
              setSearchQuery('');
              setCurrentStep('district');
            }}
          >
            <Text style={[styles.changePillText, { color: colors.primary }]}>Change District</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Search Input */}
      <View style={styles.searchWrapper}>
        <Animated.View
          style={[
            styles.searchBar,
            {
              backgroundColor: colors.card,
              borderColor: searchBorderColor,
              shadowOpacity: isSearchFocused ? 0.15 : 0.05,
            },
          ]}
        >
          <Icon
            name="search-outline"
            size={20}
            color={colors.textSecondary}
            style={styles.searchIcon}
          />
          <TextInput
            style={[styles.searchInput, { color: colors.text }]}
            placeholder={
              currentStep === 'state'
                ? 'Search state...'
                : currentStep === 'district'
                  ? `Search district in ${selectedState?.name || ''}...`
                  : `Search city in ${selectedDistrict?.name || ''}...`
            }
            placeholderTextColor={colors.textTertiary}
            value={searchQuery}
            onChangeText={setSearchQuery}
            onFocus={() => {
              setIsSearchFocused(true);
              Animated.timing(searchBorderAnim, {
                toValue: 1,
                duration: 200,
                useNativeDriver: false,
              }).start();
            }}
            onBlur={() => {
              setIsSearchFocused(false);
              Animated.timing(searchBorderAnim, {
                toValue: 0,
                duration: 200,
                useNativeDriver: false,
              }).start();
            }}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity
              onPress={() => setSearchQuery('')}
              activeOpacity={0.7}
            >
              <Icon
                name="close-circle"
                size={18}
                color={colors.textTertiary}
              />
            </TouchableOpacity>
          )}
        </Animated.View>

        {/* GPS Button (Only visible on Step 1: State) */}
        {currentStep === 'state' && (
          <Pressable
            onPress={handleUseCurrentLocation}
            onPressIn={() =>
              Animated.spring(gpsScale, {
                toValue: 0.95,
                useNativeDriver: true,
                tension: 180,
                friction: 12,
              }).start()
            }
            onPressOut={() =>
              Animated.spring(gpsScale, {
                toValue: 1,
                useNativeDriver: true,
                tension: 180,
                friction: 12,
              }).start()
            }
            disabled={isLocating}
          >
            <Animated.View
              style={[
                styles.gpsButton,
                {
                  backgroundColor: colors.card,
                  borderColor: colors.border,
                  transform: [{ scale: gpsScale }],
                },
                isLocating && { opacity: 0.6 },
              ]}
            >
              {isLocating ? (
                <ActivityIndicator size="small" color={colors.primary} />
              ) : (
                <Icon
                  name="locate-outline"
                  size={20}
                  color={colors.primary}
                />
              )}
              <Text style={[styles.gpsButtonText, { color: colors.primary }]}>
                {isLocating ? 'Locating...' : 'Use current location'}
              </Text>
            </Animated.View>
          </Pressable>
        )}
      </View>

      {/* ─── SCROLLABLE STEP CONTENT ─── */}
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: insets.bottom + 120 },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* ══════════════════════════════════════════════════════════════════
            STEP 1: SELECT STATE
            ══════════════════════════════════════════════════════════════════ */}
        {currentStep === 'state' && (
          <>
            <SectionDivider title="CHOOSE YOUR STATE" colors={colors} />
            {filteredStates.length > 0 ? (
              renderGridRows(
                filteredStates,
                selectedStateId,
                handleSelectState
              )
            ) : (
              <View style={styles.emptyState}>
                <Icon
                  name="search-outline"
                  size={40}
                  color={colors.textTertiary}
                />
                <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                  No states found
                </Text>
              </View>
            )}
          </>
        )}

        {/* ══════════════════════════════════════════════════════════════════
            STEP 2: SELECT DISTRICT
            ══════════════════════════════════════════════════════════════════ */}
        {currentStep === 'district' && (
          <>
            <SectionDivider
              title={`DISTRICTS IN ${selectedState?.name?.toUpperCase() || 'STATE'}`}
              colors={colors}
            />

            {isLoadingDistricts ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color={colors.primary} />
                <Text style={[styles.loadingText, { color: colors.textSecondary }]}>
                  Loading districts for {selectedState?.name}...
                </Text>
              </View>
            ) : filteredDistricts.length > 0 ? (
              renderGridRows(
                filteredDistricts,
                selectedDistrictId,
                handleSelectDistrict
              )
            ) : (
              <View style={styles.emptyState}>
                <Icon
                  name="location-outline"
                  size={44}
                  color={colors.textTertiary}
                />
                <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                  No districts found for this state.
                </Text>
                <Text style={[styles.emptySubtext, { color: colors.textTertiary }]}>
                  You can save your location at the state level directly.
                </Text>
              </View>
            )}
          </>
        )}

        {/* ══════════════════════════════════════════════════════════════════
            STEP 3: SELECT CITY (if available)
            ══════════════════════════════════════════════════════════════════ */}
        {currentStep === 'city' && (
          <>
            <SectionDivider
              title={`CITIES IN ${selectedDistrict?.name?.toUpperCase() || 'DISTRICT'}`}
              colors={colors}
            />

            {/* Special Option Card: Entire District / All Cities */}
            <TouchableOpacity
              style={[
                styles.allCitiesCard,
                {
                  backgroundColor:
                    selectedCityId === null
                      ? isDark
                        ? '#2A2A4D'
                        : '#E6E7FB'
                      : colors.card,
                  borderColor: selectedCityId === null ? colors.primary : colors.border,
                },
              ]}
              onPress={() => handleSelectCity(null)}
              activeOpacity={0.8}
            >
              <View style={styles.allCitiesLeft}>
                <View
                  style={[
                    styles.codeCircle,
                    {
                      width: 42,
                      height: 42,
                      borderRadius: 21,
                      backgroundColor:
                        selectedCityId === null
                          ? colors.primary
                          : isDark
                            ? '#2A2A3C'
                            : '#F1F5F9',
                      borderColor: selectedCityId === null ? colors.primary : colors.border,
                      marginBottom: 0,
                    },
                  ]}
                >
                  <Icon
                    name="map-outline"
                    size={20}
                    color={selectedCityId === null ? '#FFF' : colors.primary}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text
                    style={[
                      styles.allCitiesTitle,
                      {
                        color: selectedCityId === null ? colors.primary : colors.text,
                        fontFamily: selectedCityId === null ? 'Poppins_700Bold' : 'Poppins_600SemiBold',
                      },
                    ]}
                  >
                    Entire District (All Cities)
                  </Text>
                  <Text style={[styles.allCitiesSubtitle, { color: colors.textSecondary }]}>
                    Receive all news across {selectedDistrict?.name || 'this district'}
                  </Text>
                </View>
              </View>
              {selectedCityId === null && (
                <Icon name="checkmark-circle" size={24} color={colors.primary} />
              )}
            </TouchableOpacity>

            {isLoadingCities ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color={colors.primary} />
                <Text style={[styles.loadingText, { color: colors.textSecondary }]}>
                  Loading cities for {selectedDistrict?.name}...
                </Text>
              </View>
            ) : filteredCities.length > 0 ? (
              renderGridRows(
                filteredCities,
                selectedCityId,
                handleSelectCity
              )
            ) : (
              <View style={styles.emptyState}>
                <Icon
                  name="search-outline"
                  size={40}
                  color={colors.textTertiary}
                />
                <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                  No cities found
                </Text>
              </View>
            )}
          </>
        )}
      </ScrollView>

      {/* ─── FOOTER ACTIONS ─── */}
      <View
        style={[
          styles.footer,
          {
            backgroundColor: colors.background,
            paddingBottom: insets.bottom + 16,
            borderTopColor: colors.border,
          },
        ]}
      >
        <Animated.View style={{ transform: [{ scale: saveScale }] }}>
          {/* STEP 1 FOOTER: Continue to Districts or Save State Directly */}
          {currentStep === 'state' && (
            stateHasDistricts ? (
              <Pressable
                style={[
                  styles.saveButton,
                  !selectedStateId && { opacity: 0.5 },
                ]}
                onPress={() => {
                  if (!selectedStateId) {
                    alert('Select State', 'Please select a state to continue.');
                    return;
                  }
                  setSearchQuery('');
                  setCurrentStep('district');
                }}
                disabled={!selectedStateId}
              >
                <Text style={styles.saveButtonText}>
                  {selectedState ? `Continue to Districts (${selectedState.code || selectedState.name}) →` : 'Select a State'}
                </Text>
              </Pressable>
            ) : (
              <Pressable
                style={[
                  styles.saveButton,
                  (!selectedStateId || isSaving) && { opacity: 0.5 },
                ]}
                onPress={() => handleSave(null)}
                disabled={!selectedStateId || isSaving}
              >
                {isSaving ? (
                  <ActivityIndicator size="small" color="#FFF" style={{ marginRight: 8 }} />
                ) : (
                  <Icon name="checkmark" size={20} color="#FFF" style={{ marginRight: 8 }} />
                )}
                <Text style={styles.saveButtonText}>
                  {isSaving
                    ? 'Saving...'
                    : selectedState
                      ? `Save Location (${selectedState.name})`
                      : 'Select a State'}
                </Text>
              </Pressable>
            )
          )}

          {/* STEP 2 FOOTER: District Selection Actions */}
          {currentStep === 'district' && (
            isLoadingCities ? (
              <View style={[styles.saveButton, { opacity: 0.75 }]}>
                <ActivityIndicator size="small" color="#FFF" style={{ marginRight: 8 }} />
                <Text style={styles.saveButtonText}>Checking available cities...</Text>
              </View>
            ) : hasCitiesAvailable ? (
              <View style={{ gap: 8 }}>
                <Pressable
                  style={[
                    styles.saveButton,
                    !selectedDistrictId && { opacity: 0.5 },
                  ]}
                  onPress={() => {
                    if (!selectedDistrictId) {
                      alert('Select District', 'Please select a district to continue.');
                      return;
                    }
                    setSearchQuery('');
                    setCurrentStep('city');
                  }}
                  disabled={!selectedDistrictId}
                >
                  <Text style={styles.saveButtonText}>
                    {`Select City (${citiesList.length} in ${selectedDistrict?.name || 'District'}) →`}
                  </Text>
                </Pressable>

                <TouchableOpacity
                  style={[styles.secondaryButton, { borderColor: isDark ? 'rgba(70,72,212,0.4)' : 'rgba(70,72,212,0.25)' }]}
                  onPress={() => handleSave(null)}
                  disabled={isSaving || !selectedDistrictId}
                >
                  <Text style={[styles.secondaryButtonText, { color: colors.primary }]}>
                    {isSaving ? 'Saving...' : `Save Entire District (${selectedDistrict?.name || ''})`}
                  </Text>
                </TouchableOpacity>
              </View>
            ) : (
              <Pressable
                style={[
                  styles.saveButton,
                  (!selectedDistrictId || isSaving) && { opacity: 0.5 },
                ]}
                onPress={() => handleSave(null)}
                disabled={!selectedDistrictId || isSaving}
              >
                {isSaving ? (
                  <ActivityIndicator size="small" color="#FFF" style={{ marginRight: 8 }} />
                ) : (
                  <Icon name="checkmark" size={20} color="#FFF" style={{ marginRight: 8 }} />
                )}
                <Text style={styles.saveButtonText}>
                  {isSaving ? 'Saving...' : `Save Location (${selectedDistrict?.name || 'District'})`}
                </Text>
              </Pressable>
            )
          )}

          {/* STEP 3 FOOTER: City Selection Final Save */}
          {currentStep === 'city' && (
            <Pressable
              style={[styles.saveButton, isSaving && { opacity: 0.6 }]}
              onPress={() => handleSave()}
              disabled={isSaving}
            >
              {isSaving ? (
                <ActivityIndicator size="small" color="#FFF" style={{ marginRight: 8 }} />
              ) : (
                <Icon name="checkmark" size={20} color="#FFF" style={{ marginRight: 8 }} />
              )}
              <Text style={styles.saveButtonText}>
                {isSaving
                  ? 'Saving...'
                  : selectedCity
                    ? `Save Location (${selectedCity.name})`
                    : `Save Location (Entire ${selectedDistrict?.name || 'District'})`}
              </Text>
            </Pressable>
          )}
        </Animated.View>
      </View>
      {AlertComponent}
    </View>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// STYLES
// ═══════════════════════════════════════════════════════════════════════════

const styles = StyleSheet.create({
  container: { flex: 1 },
  purpleBlur: {
    position: 'absolute',
    right: -39,
    top: -98,
    width: 156,
    height: 393.59,
    borderRadius: 9999,
    zIndex: -1,
  },
  tealBlur: {
    position: 'absolute',
    left: -19.5,
    bottom: -49.19,
    width: 117,
    height: 295.19,
    borderRadius: 9999,
    zIndex: -1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    height: 58,
    borderBottomWidth: 1,
    position: 'relative',
  },
  headerLeftButton: {
    position: 'absolute',
    left: 20,
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    fontFamily: 'Poppins_700Bold',
    letterSpacing: -0.3,
  },
  headerSpacer: { width: 40 },

  // Stepper
  stepperContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
    borderBottomWidth: 1,
  },
  stepItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'transparent',
    gap: 6,
    maxWidth: '38%',
  },
  stepBadge: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBadgeText: {
    color: '#FFF',
    fontSize: 11,
    fontFamily: 'Poppins_700Bold',
  },
  stepText: {
    fontSize: 12,
  },

  // Context banner
  contextBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginHorizontal: HORIZONTAL_PADDING,
    marginTop: 12,
    marginBottom: 4,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
  },
  contextTextGroup: {
    flex: 1,
    marginRight: 12,
  },
  contextSubtitle: {
    fontSize: 11,
    fontFamily: 'Poppins_500Medium',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  contextTitle: {
    fontSize: 14,
    fontFamily: 'Poppins_700Bold',
    marginTop: 1,
  },
  changePill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  changePillText: {
    fontSize: 12,
    fontFamily: 'Poppins_600SemiBold',
  },

  // Search
  searchWrapper: {
    paddingHorizontal: 20,
    paddingTop: 12,
    gap: 10,
    marginBottom: 4,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 48,
    borderRadius: 14,
    paddingHorizontal: 14,
    borderWidth: 1.5,
    shadowColor: '#4648D4',
    shadowOffset: { width: 0, height: 3 },
    shadowRadius: 8,
    elevation: 2,
  },
  searchIcon: { marginRight: 10 },
  searchInput: {
    flex: 1,
    height: '100%',
    fontSize: 14,
    fontFamily: 'Poppins_400Regular',
  },
  gpsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 44,
    borderRadius: 12,
    gap: 8,
    borderWidth: 1.5,
  },
  gpsButtonText: {
    fontSize: 13,
    fontWeight: '600',
    fontFamily: 'Poppins_600SemiBold',
    letterSpacing: 0.3,
  },

  // Grid
  scrollContent: {
    paddingHorizontal: HORIZONTAL_PADDING,
    paddingTop: 12,
  },
  gridRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: CARD_GAP,
  },
  card: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
    borderRadius: 18,
    borderWidth: 2,
    shadowColor: '#4648D4',
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 14,
  },
  checkBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    zIndex: 1,
  },
  codeCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
    borderWidth: 2,
    overflow: 'hidden',
  },
  codeText: {
    fontSize: 12,
    fontWeight: '700',
    fontFamily: 'Poppins_700Bold',
    textTransform: 'uppercase',
  },
  cardName: {
    fontSize: 12,
    letterSpacing: 0.2,
    textAlign: 'center',
  },

  // Special Entire District Card
  allCitiesCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 16,
    borderWidth: 2,
    marginBottom: 16,
  },
  allCitiesLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
    marginRight: 10,
  },
  allCitiesTitle: {
    fontSize: 14,
  },
  allCitiesSubtitle: {
    fontSize: 12,
    fontFamily: 'Poppins_400Regular',
    marginTop: 1,
  },

  loadingContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
    gap: 12,
  },
  loadingText: {
    fontSize: 14,
    fontFamily: 'Poppins_500Medium',
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    gap: 8,
  },
  emptyText: {
    fontSize: 15,
    fontFamily: 'Poppins_600SemiBold',
    textAlign: 'center',
  },
  emptySubtext: {
    fontSize: 13,
    fontFamily: 'Poppins_400Regular',
    textAlign: 'center',
    paddingHorizontal: 20,
  },

  // Footer
  footer: {
    paddingHorizontal: 20,
    paddingTop: 12,
    borderTopWidth: 1,
  },
  saveButton: {
    height: 52,
    borderRadius: 9999,
    backgroundColor: '#4648D4',
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 4,
    shadowColor: '#4648D4',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
  },
  saveButtonText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '600',
    fontFamily: 'Poppins_600SemiBold',
  },
  secondaryButton: {
    height: 44,
    borderRadius: 9999,
    borderWidth: 1.5,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  secondaryButtonText: {
    fontSize: 14,
    fontFamily: 'Poppins_600SemiBold',
  },
});
