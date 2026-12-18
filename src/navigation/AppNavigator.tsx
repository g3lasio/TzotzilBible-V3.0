import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';

import HomeScreen from '../screens/HomeScreen';
import MayordomoScreen from '../screens/MayordomoScreen';
import AppDockBar from '../components/AppDockBar';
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
import LegalScreen from '../screens/LegalScreen';
import TimelineScreen from '../screens/TimelineScreen';
import TimelineEventDetailScreen from '../screens/TimelineEventDetailScreen';
import Prophecy2300Screen from '../screens/Prophecy2300Screen';
import Prophecy1260Screen from '../screens/Prophecy1260Screen';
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

/**
 * La barra inferior es el dock flotante de la Opción A refinada
 * (AppDockBar): esquinas doradas, Nevin al centro en medallón elevado
 * con anillo holográfico. Aquí solo se traduce el estado de las
 * pestañas a la ruta activa y se respeta el evento tabPress.
 */
function CustomTabBar({ state, navigation }: any) {
  const activeRoute = state.routes[state.index]?.name ?? null;
  const onNavigate = (routeName: string) => {
    const route = state.routes.find((r: any) => r.name === routeName);
    if (!route) return;
    const event = navigation.emit({
      type: 'tabPress',
      target: route.key,
      canPreventDefault: true,
    });
    if (activeRoute !== routeName && !event.defaultPrevented) {
      navigation.navigate(routeName);
    }
  };
  return <AppDockBar activeRoute={activeRoute} onNavigate={onNavigate} />;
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
      {/* MAYORDOMO: sección propia del devocional del empresario. */}
      <RootStack.Screen name="Mayordomo" component={MayordomoScreen} />
      {/* Marcadores ya no es pestaña: vive como pantalla del stack raíz. */}
      <RootStack.Screen name="Bookmarks" component={BookmarksScreen} />
      <RootStack.Screen name="Moments" component={MomentsScreen} />
      <RootStack.Screen name="About" component={AboutScreen} />
      <RootStack.Screen name="ContactSupport" component={ContactSupportScreen} />
      <RootStack.Screen name="Legal" component={LegalScreen} />
      <RootStack.Screen name="Timeline" component={TimelineScreen} />
      <RootStack.Screen name="TimelineEventDetail" component={TimelineEventDetailScreen} />
      <RootStack.Screen name="Prophecy2300" component={Prophecy2300Screen} />
      <RootStack.Screen name="Prophecy1260" component={Prophecy1260Screen} />
      <RootStack.Screen name="ReadingPlan" component={ReadingPlanScreen} />
      <RootStack.Screen name="ReadingPlanDay" component={ReadingPlanDayScreen} />
      <RootStack.Screen name="ReadingPlanSettings" component={ReadingPlanSettingsScreen} />
    </RootStack.Navigator>
  );
}
