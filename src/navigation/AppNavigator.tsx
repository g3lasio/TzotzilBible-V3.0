import React from 'react';
import { View, StyleSheet, Platform, TouchableOpacity } from 'react-native';
import { Text } from 'react-native-paper';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets, SafeAreaView } from 'react-native-safe-area-context';

import HomeScreen from '../screens/HomeScreen';
import BibleScreen from '../screens/BibleScreen';
import ChapterScreen from '../screens/ChapterScreen';
import VersesScreen from '../screens/VersesScreen';
import VerseCommentaryScreen from '../screens/VerseCommentaryScreen';
import SearchScreen from '../screens/SearchScreen';
import NevinScreen from '../screens/NevinScreen';
import DeuteroScreen from '../screens/DeuteroScreen';
import BookmarksScreen from '../screens/BookmarksScreen';
import MomentsScreen from '../screens/MomentsScreen';
import SettingsScreen from '../screens/SettingsScreen';
import AboutScreen from '../screens/AboutScreen';
import ContactSupportScreen from '../screens/ContactSupportScreen';
import TimelineScreen from '../screens/TimelineScreen';
import TimelineEventDetailScreen from '../screens/TimelineEventDetailScreen';
import ReadingPlanScreen from '../screens/ReadingPlanScreen';
import ReadingPlanDayScreen from '../screens/ReadingPlanDayScreen';
import ReadingPlanSettingsScreen from '../screens/ReadingPlanSettingsScreen';
import { useTheme } from '../theme/ThemeContext';
import type { RootStackParamList, TabParamList, BibleStackParamList } from '../types/navigation';

const RootStack = createNativeStackNavigator<RootStackParamList>();
const BibleStack = createNativeStackNavigator<BibleStackParamList>();
const Tab = createBottomTabNavigator<TabParamList>();

function BibleStackNavigator() {
  const { colors } = useTheme();
  return (
    <BibleStack.Navigator
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <BibleStack.Screen name="BibleList" component={BibleScreen} />
      <BibleStack.Screen name="Chapter" component={ChapterScreen} />
      <BibleStack.Screen name="Verses" component={VersesScreen} />
      <BibleStack.Screen name="VerseCommentary" component={VerseCommentaryScreen} />
      {/* Nevin tiene su pestaña (NevinTab); esta ruta dentro de «Leer» da el
          acceso contextual con versículo desde el menú de versículo. */}
      <BibleStack.Screen name="Nevin" component={NevinScreen} />
      {/* Bloque E: lector deuterocanónico (módulo separado de los 66). */}
      <BibleStack.Screen name="Deutero" component={DeuteroScreen} />
    </BibleStack.Navigator>
  );
}

const TAB_ICONS: Record<string, string> = {
  HomeTab: 'home',
  BibleTab: 'book-open-page-variant',
  NevinTab: 'creation',
  SearchTab: 'magnify',
  SettingsTab: 'cog',
};

function CustomTabBar({ state, descriptors, navigation }: any) {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const minAndroidPadding = 8;
  const bottomPadding = Platform.OS === 'android'
    ? Math.max(insets.bottom + minAndroidPadding, minAndroidPadding)
    : Math.max(insets.bottom, 20);

  return (
    <SafeAreaView
      edges={['bottom']}
      style={[styles.tabBarContainer, { backgroundColor: colors.surface, paddingBottom: Platform.OS === 'android' ? bottomPadding : 0 }]}
    >
      <View style={[styles.tabBarLine, { backgroundColor: colors.border }]} />
      <View style={[styles.tabBar, Platform.OS !== 'android' && { paddingBottom: bottomPadding }]}>
        {state.routes.map((route: any, index: number) => {
          const { options } = descriptors[route.key];
          const label = options.tabBarLabel ?? options.title ?? route.name;
          const isFocused = state.index === index;
          const iconName = TAB_ICONS[route.name] || 'circle';

          const onPress = () => {
            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!isFocused && !event.defaultPrevented) {
              navigation.navigate(route.name);
            }
          };

          return (
            <TouchableOpacity
              key={route.key}
              style={styles.tabItem}
              onPress={onPress}
              accessibilityRole="button"
              accessibilityLabel={String(label)}
            >
              <MaterialCommunityIcons
                name={iconName as any}
                size={26}
                color={isFocused ? colors.accent : colors.textMuted}
              />
              <Text
                style={[
                  styles.tabLabel,
                  { color: isFocused ? colors.accent : colors.textMuted },
                  isFocused && styles.tabLabelActive,
                ]}
              >
                {label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </SafeAreaView>
  );
}

function MainTabNavigator() {
  return (
    <Tab.Navigator
      tabBar={(props) => <CustomTabBar {...props} />}
      screenOptions={{
        headerShown: false,
      }}
      initialRouteName="HomeTab"
    >
      <Tab.Screen
        name="HomeTab"
        component={HomeScreen}
        options={{ tabBarLabel: 'INICIO' }}
      />
      <Tab.Screen
        name="BibleTab"
        component={BibleStackNavigator}
        options={{ tabBarLabel: 'LEER' }}
      />
      <Tab.Screen
        name="NevinTab"
        component={NevinScreen}
        options={{ tabBarLabel: 'NEVIN' }}
      />
      <Tab.Screen
        name="SearchTab"
        component={SearchScreen}
        options={{ tabBarLabel: 'BUSCAR' }}
      />
      <Tab.Screen
        name="SettingsTab"
        component={SettingsScreen}
        options={{ tabBarLabel: 'AJUSTES' }}
      />
    </Tab.Navigator>
  );
}

export default function AppNavigator() {
  const { colors } = useTheme();
  return (
    <RootStack.Navigator
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <RootStack.Screen name="MainTabs" component={MainTabNavigator} />
      {/* Marcadores ya no es pestaña: vive como pantalla del stack raíz. */}
      <RootStack.Screen name="Bookmarks" component={BookmarksScreen} />
      <RootStack.Screen name="Moments" component={MomentsScreen} />
      <RootStack.Screen name="About" component={AboutScreen} />
      <RootStack.Screen name="ContactSupport" component={ContactSupportScreen} />
      <RootStack.Screen name="Timeline" component={TimelineScreen} />
      <RootStack.Screen name="TimelineEventDetail" component={TimelineEventDetailScreen} />
      <RootStack.Screen name="ReadingPlan" component={ReadingPlanScreen} />
      <RootStack.Screen name="ReadingPlanDay" component={ReadingPlanDayScreen} />
      <RootStack.Screen name="ReadingPlanSettings" component={ReadingPlanSettingsScreen} />
    </RootStack.Navigator>
  );
}

const styles = StyleSheet.create({
  tabBarContainer: {
  },
  tabBarLine: {
    height: 1,
  },
  tabBar: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingTop: 10,
  },
  tabItem: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    minHeight: 48,
    minWidth: 56,
  },
  tabLabel: {
    fontSize: 10,
    fontWeight: '600',
    marginTop: 4,
    letterSpacing: 0.5,
  },
  tabLabelActive: {
    fontWeight: '800',
  },
});
