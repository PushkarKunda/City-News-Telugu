import React, { useState, useMemo, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { haptics } from '@/utils/haptics';
import { Icon } from '@/components/ui/icons';
import { useTheme } from '@/hooks/useTheme';
import { useDistrictsList } from '@/hooks/useApi';
import { locationApi, City } from '@/services/api/location';

// ═══════════════════════════════════════════════════════════════════════════
// OFFICIAL DISTRICT FALLBACKS (Verified with live backend database IDs)
// ═══════════════════════════════════════════════════════════════════════════

interface DistrictItem {
  id: number;
  name: string;
  nameTe?: string;
  stateId: number;
}

const AP_FALLBACK_DISTRICTS: DistrictItem[] = [
  { id: 20, name: 'Alluri Sitharama Raju', nameTe: 'అల్లూరి సీతారామరాజు', stateId: 1 },
  { id: 19, name: 'Anakapalli', nameTe: 'అనకాపల్లి', stateId: 1 },
  { id: 22, name: 'Anantapuramu', nameTe: 'అనంతపురం', stateId: 1 },
  { id: 14, name: 'Annamayya', nameTe: 'అన్నమయ్య', stateId: 1 },
  { id: 2, name: 'Bapatla', nameTe: 'బాపట్ల', stateId: 1 },
  { id: 12, name: 'Chittoor', nameTe: 'చిత్తూరు', stateId: 1 },
  { id: 7, name: 'Dr. B.R. Ambedkar Konaseema', nameTe: 'కోనసీమ', stateId: 1 },
  { id: 24, name: 'East Godavari', nameTe: 'తూర్పు గోదావరి', stateId: 1 },
  { id: 13, name: 'Eluru', nameTe: 'ఏలూరు', stateId: 1 },
  { id: 10, name: 'Guntur', nameTe: 'గుంటూరు', stateId: 1 },
  { id: 18, name: 'Kakinada', nameTe: 'కాకినాడ', stateId: 1 },
  { id: 17, name: 'Krishna', nameTe: 'కృష్ణా', stateId: 1 },
  { id: 16, name: 'Kurnool', nameTe: 'కర్నూలు', stateId: 1 },
  { id: 25, name: 'Nandyal', nameTe: 'నంద్యాల', stateId: 1 },
  { id: 1, name: 'NTR', nameTe: 'ఎన్టీఆర్', stateId: 1 },
  { id: 3, name: 'Palnadu', nameTe: 'పల్నాడు', stateId: 1 },
  { id: 5, name: 'Prakasam', nameTe: 'ప్రకాశం', stateId: 1 },
  { id: 11, name: 'Srikakulam', nameTe: 'శ్రీకాకుళం', stateId: 1 },
  { id: 6, name: 'Sri Potti Sriramulu Nellore', nameTe: 'నెల్లూరు', stateId: 1 },
  { id: 4, name: 'Sri Sathya Sai', nameTe: 'శ్రీ సత్యసాయి', stateId: 1 },
  { id: 15, name: 'Tirupati', nameTe: 'తిరుపతి', stateId: 1 },
  { id: 21, name: 'Visakhapatnam', nameTe: 'విశాఖపట్నం', stateId: 1 },
  { id: 8, name: 'Vizianagaram', nameTe: 'విజయనగరం', stateId: 1 },
  { id: 9, name: 'West Godavari', nameTe: 'పశ్చిమ గోదావరి', stateId: 1 },
  { id: 23, name: 'YSR Kadapa', nameTe: 'వైఎస్ఆర్ కడప', stateId: 1 },
];

const TS_FALLBACK_DISTRICTS: DistrictItem[] = [
  { id: 32, name: 'Adilabad', nameTe: 'ఆదిలాబాద్', stateId: 2 },
  { id: 50, name: 'Bhadradri Kothagudem', nameTe: 'భద్రాద్రి కొత్తగూడెం', stateId: 2 },
  { id: 27, name: 'Hanamkonda', nameTe: 'హనుమకొండ', stateId: 2 },
  { id: 33, name: 'Hyderabad', nameTe: 'హైదరాబాద్', stateId: 2 },
  { id: 44, name: 'Jagtial', nameTe: 'జగిత్యాల', stateId: 2 },
  { id: 39, name: 'Jangaon', nameTe: 'జనగామ', stateId: 2 },
  { id: 40, name: 'Jayashankar Bhupalpally', nameTe: 'జయశంకర్ భూపాలపల్లి', stateId: 2 },
  { id: 55, name: 'Jogulamba Gadwal', nameTe: 'జోగులాంబ గద్వాల', stateId: 2 },
  { id: 53, name: 'Kamareddy', nameTe: 'కామారెడ్డి', stateId: 2 },
  { id: 46, name: 'Karimnagar', nameTe: 'కరీంనగర్', stateId: 2 },
  { id: 28, name: 'Khammam', nameTe: 'ఖమ్మం', stateId: 2 },
  { id: 36, name: 'Komaram Bheem Asifabad', nameTe: 'కొమరం భీమ్ ఆసిఫాబాద్', stateId: 2 },
  { id: 49, name: 'Mahabubabad', nameTe: 'మహబూబాబాద్', stateId: 2 },
  { id: 58, name: 'Mahabubnagar', nameTe: 'మహబూబ్ నగర్', stateId: 2 },
  { id: 26, name: 'Mancherial', nameTe: 'మంచిర్యాల', stateId: 2 },
  { id: 54, name: 'Medak', nameTe: 'మెదక్', stateId: 2 },
  { id: 57, name: 'Medchal–Malkajgiri', nameTe: 'మేడ్చల్-మల్కాజ్‌గిరి', stateId: 2 },
  { id: 47, name: 'Mulugu', nameTe: 'ములుగు', stateId: 2 },
  { id: 41, name: 'Nagarkurnool', nameTe: 'నాగర్ కర్నూల్', stateId: 2 },
  { id: 34, name: 'Nalgonda', nameTe: 'నల్గొండ', stateId: 2 },
  { id: 52, name: 'Narayanpet', nameTe: 'నారాయణపేట', stateId: 2 },
  { id: 51, name: 'Nirmal', nameTe: 'నిర్మల్', stateId: 2 },
  { id: 43, name: 'Nizamabad', nameTe: 'నిజామాబాద్', stateId: 2 },
  { id: 30, name: 'Peddapalli', nameTe: 'పెద్దపల్లి', stateId: 2 },
  { id: 48, name: 'Rajanna Sircilla', nameTe: 'రాజన్న సిరిసిల్ల', stateId: 2 },
  { id: 45, name: 'Ranga Reddy', nameTe: 'రంగారెడ్డి', stateId: 2 },
  { id: 29, name: 'Sangareddy', nameTe: 'సంగారెడ్డి', stateId: 2 },
  { id: 35, name: 'Siddipet', nameTe: 'సిద్దిపేట', stateId: 2 },
  { id: 31, name: 'Suryapet', nameTe: 'సూర్యాపేట', stateId: 2 },
  { id: 38, name: 'Vikarabad', nameTe: 'వికారాబాద్', stateId: 2 },
  { id: 37, name: 'Wanaparthy', nameTe: 'వనపర్తి', stateId: 2 },
  { id: 42, name: 'Warangal', nameTe: 'వరంగల్', stateId: 2 },
  { id: 56, name: 'Yadadri Bhuvanagiri', nameTe: 'యాదాద్రి భువనగిరి', stateId: 2 },
];

export interface SelectedDistrictPayload {
  districtId: number;
  districtName: string;
  stateId: number;
  stateName: string;
  cityId?: number | null;
  cityName?: string | null;
}

interface DistrictPickerModalProps {
  visible: boolean;
  onClose: () => void;
  currentDistrictName?: string | null;
  currentCityName?: string | null;
  currentStateId?: number | null;
  onSelectDistrict: (payload: SelectedDistrictPayload) => void;
  onOpenAdvancedSettings?: () => void;
}

export function DistrictPickerModal({
  visible,
  onClose,
  currentDistrictName,
  currentCityName,
  currentStateId = 1,
  onSelectDistrict,
  onOpenAdvancedSettings,
}: DistrictPickerModalProps) {
  const { colors, isDark } = useTheme();

  const [activeStateTab, setActiveStateTab] = useState<'ap' | 'ts'>(
    currentStateId === 2 ? 'ts' : 'ap'
  );
  const [searchQuery, setSearchQuery] = useState('');

  // Keep state tab synchronized with current selection whenever modal opens
  useEffect(() => {
    if (currentStateId === 2) {
      setActiveStateTab('ts');
    } else if (currentStateId === 1) {
      setActiveStateTab('ap');
    } else if (currentDistrictName) {
      const isTs = TS_FALLBACK_DISTRICTS.some(
        (d) => d.name.toLowerCase() === currentDistrictName.toLowerCase()
      );
      if (isTs) {
        setActiveStateTab('ts');
      } else {
        setActiveStateTab('ap');
      }
    }
  }, [currentStateId, currentDistrictName, visible]);

  // Sub-view: When a district has cities (e.g. Bapatla)
  const [selectedDistrictForCities, setSelectedDistrictForCities] = useState<DistrictItem | null>(null);
  const [citiesForDistrict, setCitiesForDistrict] = useState<City[]>([]);
  const [isLoadingCities, setIsLoadingCities] = useState(false);

  // Live API districts with fallback
  const { data: apiDistricts = [] } = useDistrictsList(activeStateTab);

  const displayedDistricts = useMemo(() => {
    const fallbackList = activeStateTab === 'ap' ? AP_FALLBACK_DISTRICTS : TS_FALLBACK_DISTRICTS;
    
    // Combine API data if available or use curated fallback
    let list: DistrictItem[] = [];
    if (apiDistricts && apiDistricts.length > 0) {
      list = apiDistricts.map((d: any) => {
        const match = fallbackList.find(
          (f) => f.name.toLowerCase() === d.name.toLowerCase()
        );
        return {
          id: Number(d.backendId || d.id) || (match?.id ?? 0),
          name: d.name,
          nameTe: match?.nameTe,
          stateId: activeStateTab === 'ap' ? 1 : 2,
        };
      });
    } else {
      list = fallbackList;
    }

    if (!searchQuery.trim()) return list;

    const q = searchQuery.toLowerCase().trim();
    return list.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        (item.nameTe && item.nameTe.includes(q))
    );
  }, [activeStateTab, apiDistricts, searchQuery]);

  const filteredCities = useMemo(() => {
    if (!searchQuery.trim()) return citiesForDistrict;
    const q = searchQuery.toLowerCase().trim();
    return citiesForDistrict.filter((c) => c.name.toLowerCase().includes(q));
  }, [citiesForDistrict, searchQuery]);

  // District Selection Handler
  const handleSelectDistrict = async (item: DistrictItem) => {
    haptics.tap();

    setIsLoadingCities(true);
    try {
      const cities = await locationApi.getCitiesByDistrict(item.id);
      if (Array.isArray(cities) && cities.length > 0) {
        // Cities exist for this district (e.g. Bapatla) -> Show city options
        setSelectedDistrictForCities(item);
        setCitiesForDistrict(cities);
        setSearchQuery('');
        setIsLoadingCities(false);
        return;
      }
    } catch {}

    setIsLoadingCities(false);
    // No cities exist for this district -> Save district directly with city_id: null
    const stateName = activeStateTab === 'ap' ? 'Andhra Pradesh' : 'Telangana';
    onSelectDistrict({
      districtId: item.id,
      districtName: item.name,
      stateId: activeStateTab === 'ap' ? 1 : 2,
      stateName,
      cityId: null,
      cityName: null,
    });
    handleModalClose();
  };

  // City Selection Handler
  const handleSelectCity = (city: City | null) => {
    haptics.tap();
    if (!selectedDistrictForCities) return;

    const stateName = selectedDistrictForCities.stateId === 1 ? 'Andhra Pradesh' : 'Telangana';
    onSelectDistrict({
      districtId: selectedDistrictForCities.id,
      districtName: selectedDistrictForCities.name,
      stateId: selectedDistrictForCities.stateId,
      stateName,
      cityId: city ? city.id : null,
      cityName: city ? city.name : null,
    });
    handleModalClose();
  };

  const handleModalClose = () => {
    setSelectedDistrictForCities(null);
    setCitiesForDistrict([]);
    setSearchQuery('');
    onClose();
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={handleModalClose}
    >
      <View style={[styles.modalOverlay, { backgroundColor: colors.modalOverlay }]}>
        <TouchableOpacity style={styles.backdrop} activeOpacity={1} onPress={handleModalClose} />

        <View
          style={[
            styles.modalContainer,
            {
              backgroundColor: colors.sheet,
              borderTopColor: isDark ? colors.borderGlass : colors.border,
            },
          ]}
        >
          {/* Sheet Handle */}
          <View
            style={[
              styles.sheetHandle,
              { backgroundColor: isDark ? 'rgba(99, 102, 241, 0.4)' : colors.indicator },
            ]}
          />

          {/* Header */}
          <View style={[styles.headerRow, { borderBottomColor: colors.divider }]}>
            {selectedDistrictForCities ? (
              <View style={styles.headerTitleWrap}>
                <TouchableOpacity
                  onPress={() => {
                    setSelectedDistrictForCities(null);
                    setCitiesForDistrict([]);
                    setSearchQuery('');
                  }}
                  style={styles.backBtn}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Icon name="arrow-back" size={20} color={colors.primary} />
                </TouchableOpacity>
                <View style={{ marginLeft: 6 }}>
                  <Text style={[styles.headerTitle, { color: colors.text }]}>
                    {selectedDistrictForCities.nameTe || selectedDistrictForCities.name} నగరాలు
                  </Text>
                  <Text style={[styles.headerSubtitle, { color: colors.textSecondary }]}>
                    Select City / Town in {selectedDistrictForCities.name}
                  </Text>
                </View>
              </View>
            ) : (
              <View style={styles.headerTitleWrap}>
                <Icon name="location" size={20} color={colors.primary} />
                <View style={{ marginLeft: 8 }}>
                  <Text style={[styles.headerTitle, { color: colors.text }]}>
                    జిల్లా ఎంచుకోండి
                  </Text>
                  <Text style={[styles.headerSubtitle, { color: colors.textSecondary }]}>
                    Select District for News
                  </Text>
                </View>
              </View>
            )}

            <TouchableOpacity
              onPress={handleModalClose}
              style={[
                styles.closeBtn,
                { backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : '#F1F5F9' },
              ]}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Icon name="close" size={20} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          {/* State Switcher Pills (Only shown when browsing districts) */}
          {!selectedDistrictForCities && (
            <View style={[styles.statePillsRow, { backgroundColor: isDark ? '#161622' : '#F1F5F9' }]}>
              <TouchableOpacity
                style={[
                  styles.statePill,
                  activeStateTab === 'ap' && {
                    backgroundColor: colors.primary,
                    shadowColor: colors.primary,
                    shadowOffset: { width: 0, height: 2 },
                    shadowOpacity: 0.3,
                    shadowRadius: 4,
                    elevation: 3,
                  },
                ]}
                onPress={() => {
                  haptics.tap();
                  setActiveStateTab('ap');
                }}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.statePillText,
                    { color: activeStateTab === 'ap' ? '#FFFFFF' : colors.textSecondary },
                  ]}
                >
                  ఆంధ్రప్రదేశ్ (AP - 25)
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.statePill,
                  activeStateTab === 'ts' && {
                    backgroundColor: colors.primary,
                    shadowColor: colors.primary,
                    shadowOffset: { width: 0, height: 2 },
                    shadowOpacity: 0.3,
                    shadowRadius: 4,
                    elevation: 3,
                  },
                ]}
                onPress={() => {
                  haptics.tap();
                  setActiveStateTab('ts');
                }}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.statePillText,
                    { color: activeStateTab === 'ts' ? '#FFFFFF' : colors.textSecondary },
                  ]}
                >
                  తెలంగాణ (TS - 33)
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Search Box */}
          <View
            style={[
              styles.searchBox,
              {
                backgroundColor: isDark ? '#181826' : '#F8FAFC',
                borderColor: colors.border,
              },
            ]}
          >
            <Icon name="search" size={17} color={colors.textTertiary} />
            <TextInput
              style={[styles.searchInput, { color: colors.text }]}
              placeholder={
                selectedDistrictForCities
                  ? `Search city in ${selectedDistrictForCities.name}...`
                  : 'Search district / వెతకండి...'
              }
              placeholderTextColor={colors.textTertiary}
              value={searchQuery}
              onChangeText={setSearchQuery}
              autoCorrect={false}
              clearButtonMode="while-editing"
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <Icon name="close-circle" size={18} color={colors.textTertiary} />
              </TouchableOpacity>
            )}
          </View>

          {/* Loading Indicator for Cities */}
          {isLoadingCities && (
            <View style={styles.loadingBox}>
              <ActivityIndicator size="small" color={colors.primary} />
              <Text style={[styles.loadingBoxText, { color: colors.textSecondary }]}>
                Loading cities...
              </Text>
            </View>
          )}

          {/* ─── CITIES VIEW (When Bapatla or a district with cities is tapped) ─── */}
          {selectedDistrictForCities ? (
            <ScrollView
              style={styles.districtsScroll}
              contentContainerStyle={styles.districtsGrid}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              {/* Option 1: Entire District (All Cities) */}
              <TouchableOpacity
                style={[
                  styles.entireDistrictCard,
                  {
                    backgroundColor:
                      !currentCityName || currentCityName.toLowerCase() === selectedDistrictForCities.name.toLowerCase()
                        ? isDark
                          ? 'rgba(99, 102, 241, 0.22)'
                          : 'rgba(70, 72, 212, 0.12)'
                        : isDark
                        ? '#171725'
                        : '#FFFFFF',
                    borderColor:
                      !currentCityName || currentCityName.toLowerCase() === selectedDistrictForCities.name.toLowerCase()
                        ? colors.primary
                        : colors.border,
                  },
                ]}
                onPress={() => handleSelectCity(null)}
                activeOpacity={0.7}
              >
                <View style={styles.districtCardContent}>
                  <Text
                    style={[
                      styles.districtName,
                      {
                        color: colors.primary,
                        fontFamily: 'Poppins_700Bold',
                      },
                    ]}
                    numberOfLines={1}
                  >
                    Entire District (మొత్తం జిల్లా)
                  </Text>
                  <Text style={[styles.districtNameTe, { color: colors.textSecondary }]}>
                    All news from across {selectedDistrictForCities.name}
                  </Text>
                </View>
                {(!currentCityName || currentCityName.toLowerCase() === selectedDistrictForCities.name.toLowerCase()) && (
                  <Icon name="checkmark-circle" size={20} color={colors.primary} />
                )}
              </TouchableOpacity>

              {/* Specific Cities List */}
              {filteredCities.map((city) => {
                const isSelected =
                  currentCityName &&
                  currentCityName.toLowerCase() === city.name.toLowerCase();

                return (
                  <TouchableOpacity
                    key={`city-${city.id}-${city.name}`}
                    style={[
                      styles.districtCard,
                      {
                        backgroundColor: isSelected
                          ? isDark
                            ? 'rgba(99, 102, 241, 0.22)'
                            : 'rgba(70, 72, 212, 0.12)'
                          : isDark
                          ? '#171725'
                          : '#FFFFFF',
                        borderColor: isSelected ? colors.primary : colors.border,
                      },
                    ]}
                    onPress={() => handleSelectCity(city)}
                    activeOpacity={0.7}
                  >
                    <View style={styles.districtCardContent}>
                      <Text
                        style={[
                          styles.districtName,
                          {
                            color: isSelected ? colors.primary : colors.text,
                            fontFamily: isSelected ? 'Poppins_700Bold' : 'Poppins_500Medium',
                          },
                        ]}
                        numberOfLines={1}
                      >
                        {city.name}
                      </Text>
                    </View>
                    {isSelected && (
                      <Icon
                        name="checkmark-circle"
                        size={18}
                        color={colors.primary}
                        style={{ marginLeft: 6 }}
                      />
                    )}
                  </TouchableOpacity>
                );
              })}

              {filteredCities.length === 0 && (
                <View style={styles.emptyWrap}>
                  <Icon name="location-outline" size={36} color={colors.textTertiary} />
                  <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                    No cities found for &quot;{searchQuery}&quot;
                  </Text>
                </View>
              )}
            </ScrollView>
          ) : (
            /* ─── DISTRICTS LIST VIEW (Official AP/TS Districts) ─── */
            <ScrollView
              style={styles.districtsScroll}
              contentContainerStyle={styles.districtsGrid}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              {displayedDistricts.map((item) => {
                const isSelected =
                  currentDistrictName &&
                  currentDistrictName.toLowerCase() === item.name.toLowerCase();

                return (
                  <TouchableOpacity
                    key={`dist-${item.id}-${item.name}`}
                    style={[
                      styles.districtCard,
                      {
                        backgroundColor: isSelected
                          ? isDark
                            ? 'rgba(99, 102, 241, 0.22)'
                            : 'rgba(70, 72, 212, 0.12)'
                          : isDark
                          ? '#171725'
                          : '#FFFFFF',
                        borderColor: isSelected ? colors.primary : colors.border,
                      },
                    ]}
                    onPress={() => handleSelectDistrict(item)}
                    activeOpacity={0.7}
                  >
                    <View style={styles.districtCardContent}>
                      <Text
                        style={[
                          styles.districtName,
                          {
                            color: isSelected ? colors.primary : colors.text,
                            fontFamily: isSelected ? 'Poppins_700Bold' : 'Poppins_500Medium',
                          },
                        ]}
                        numberOfLines={1}
                      >
                        {item.name}
                      </Text>
                      {item.nameTe && (
                        <Text
                          style={[
                            styles.districtNameTe,
                            {
                              color: isSelected ? colors.primary : colors.textSecondary,
                            },
                          ]}
                          numberOfLines={1}
                        >
                          {item.nameTe}
                        </Text>
                      )}
                    </View>
                    {isSelected && (
                      <Icon
                        name="checkmark-circle"
                        size={18}
                        color={colors.primary}
                        style={{ marginLeft: 6 }}
                      />
                    )}
                  </TouchableOpacity>
                );
              })}

              {displayedDistricts.length === 0 && (
                <View style={styles.emptyWrap}>
                  <Icon name="location-outline" size={36} color={colors.textTertiary} />
                  <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                    No districts found for &quot;{searchQuery}&quot;
                  </Text>
                </View>
              )}
            </ScrollView>
          )}

          {/* Footer: GPS & Detailed Mandal Setup */}
          {onOpenAdvancedSettings && (
            <View style={[styles.footerRow, { borderTopColor: colors.divider }]}>
              <TouchableOpacity
                style={styles.advancedBtn}
                onPress={() => {
                  handleModalClose();
                  onOpenAdvancedSettings();
                }}
                activeOpacity={0.7}
              >
                <Icon name="navigate-circle-outline" size={17} color={colors.primary} />
                <Text style={[styles.advancedBtnText, { color: colors.primary }]}>
                  GPS Auto-detect & Mandal / Village Settings →
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    flex: 1,
  },
  modalContainer: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    maxHeight: '82%',
    minHeight: 380,
    paddingBottom: Platform.OS === 'ios' ? 28 : 16,
  },
  sheetHandle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginTop: 8,
    marginBottom: 4,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  backBtn: {
    paddingRight: 6,
    paddingVertical: 4,
  },
  headerTitle: {
    fontSize: 16,
    fontFamily: 'Poppins_700Bold',
  },
  headerSubtitle: {
    fontSize: 11,
    fontFamily: 'Poppins_400Regular',
    marginTop: -2,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statePillsRow: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: 12,
    padding: 3,
    gap: 4,
  },
  statePill: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statePillText: {
    fontSize: 12,
    fontFamily: 'Poppins_600SemiBold',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    marginTop: 10,
    marginBottom: 6,
    paddingHorizontal: 12,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    marginLeft: 8,
    fontSize: 13,
    fontFamily: 'Poppins_400Regular',
    paddingVertical: 0,
  },
  loadingBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    gap: 8,
  },
  loadingBoxText: {
    fontSize: 12,
    fontFamily: 'Poppins_500Medium',
  },
  districtsScroll: {
    flex: 1,
    marginTop: 4,
  },
  districtsGrid: {
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 16,
    gap: 8,
  },
  districtCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1.5,
  },
  entireDistrictCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 2,
    marginBottom: 4,
  },
  districtCardContent: {
    flex: 1,
  },
  districtName: {
    fontSize: 14,
  },
  districtNameTe: {
    fontSize: 11,
    fontFamily: 'Poppins_400Regular',
    marginTop: 1,
  },
  emptyWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 36,
    gap: 8,
  },
  emptyText: {
    fontSize: 13,
    fontFamily: 'Poppins_500Medium',
  },
  footerRow: {
    paddingHorizontal: 16,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  advancedBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    gap: 6,
  },
  advancedBtnText: {
    fontSize: 12,
    fontFamily: 'Poppins_600SemiBold',
  },
});
