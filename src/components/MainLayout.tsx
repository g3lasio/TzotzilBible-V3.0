import React, { useState } from 'react';
import { View, StyleSheet, TouchableOpacity, Modal, Dimensions, Image } from 'react-native';
import { Text, IconButton } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList, TabParamList } from '../types/navigation';
import { useTheme } from '../theme/ThemeContext';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

const { width } = Dimensions.get('window');

interface MainLayoutProps {
  children: React.ReactNode;
  showBackButton?: boolean;
  title?: string;
  onBackPress?: () => void;
  /** Acción opcional a la derecha del título (antes del botón de menú). */
  headerRight?: React.ReactNode;
  /**
   * Reservar también el inset inferior (home indicator). Solo para
   * pantallas del stack raíz SIN dock inferior: en las pestañas el dock
   * (AppDockBar) ya aplica `insets.bottom` y sumarlo aquí duplicaría
   * el espacio al pie.
   */
  safeBottom?: boolean;
}

type MenuItem = {
  name: string;
  icon: string;
  /** Icono como imagen (p. ej. la llave dorada de MAYORDOMO) en vez de glifo. */
  image?: any;
  label: string;
  labelTzotzil?: string;
  action: 'tab' | 'root' | 'nevin';
  route?: keyof TabParamList | keyof RootStackParamList;
};

const menuItems: MenuItem[] = [
  { name: 'Home', icon: 'home', label: 'Inicio', action: 'tab', route: 'HomeTab' },
  { name: 'Bible', icon: 'book-open-page-variant', label: 'Leer la Biblia', action: 'tab', route: 'BibleTab' },
  // MAYORDOMO va tercero, tras «Leer la Biblia», con su llave dorada.
  { name: 'Mayordomo', icon: 'key', image: require('../../assets/mayordomo-key-menu.png'), label: 'MAYORDOMO', action: 'root', route: 'Mayordomo' },
  { name: 'Search', icon: 'magnify', label: 'Buscar', action: 'tab', route: 'SearchTab' },
  { name: 'Bookmarks', icon: 'bookmark-multiple', label: 'Marcadores e historial', action: 'root', route: 'Bookmarks' },
  { name: 'Nevin', icon: 'creation', label: 'Preguntar a Nevin', action: 'nevin' },
  { name: 'ReadingPlan', icon: 'book-clock', label: 'Plan de lectura', action: 'root', route: 'ReadingPlan' },
  { name: 'Timeline', icon: 'timeline-text', label: 'Cronología bíblica', action: 'root', route: 'Timeline' },
  { name: 'Settings', icon: 'cog', label: 'Ajustes', action: 'tab', route: 'SettingsTab' },
];

export default function MainLayout({ children, showBackButton = false, title, onBackPress, headerRight, safeBottom = false }: MainLayoutProps) {
  const navigation = useNavigation<NavigationProp>();
  const route = useRoute();
  const [menuVisible, setMenuVisible] = useState(false);
  const { colors } = useTheme();

  const currentRoute = route.name;

  const handleNavigate = (item: MenuItem) => {
    setMenuVisible(false);
    if (item.action === 'nevin') {
      navigation.navigate('MainTabs', { screen: 'NevinTab' } as any);
    } else if (item.action === 'tab') {
      navigation.navigate('MainTabs', { screen: item.route } as any);
    } else {
      navigation.navigate(item.route as 'Bookmarks' | 'ReadingPlan' | 'Timeline' | 'Mayordomo');
    }
  };

  const isActive = (item: MenuItem) => {
    const tabRouteMap: Record<string, string[]> = {
      'HomeTab': ['HomeTab', 'Home'],
      'BibleTab': ['BibleList', 'Bible', 'Chapter', 'Verses', 'VerseCommentary', 'BibleTab'],
      'SearchTab': ['Search', 'SearchTab'],
      'Bookmarks': ['Bookmarks'],
      'Mayordomo': ['Mayordomo'],
      'ReadingPlan': ['ReadingPlan', 'ReadingPlanDay', 'ReadingPlanSettings'],
      'Timeline': ['Timeline', 'TimelineEventDetail'],
      'SettingsTab': ['Settings', 'SettingsTab'],
    };
    if (item.action === 'nevin') return currentRoute === 'Nevin' || currentRoute === 'NevinTab';
    return tabRouteMap[item.route as string]?.includes(currentRoute) || false;
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <SafeAreaView style={styles.safeArea} edges={safeBottom ? ['top', 'bottom'] : ['top']}>
        <View style={[styles.header, { borderBottomColor: colors.border, backgroundColor: colors.surface }]}>
          <View style={styles.headerLeft}>
            {showBackButton ? (
              <IconButton
                icon="arrow-left"
                iconColor={colors.system}
                size={24}
                onPress={onBackPress || (() => navigation.goBack())}
              />
            ) : (
              <View style={styles.logoContainer}>
                <Image
                  source={require('../../assets/icon.png')}
                  style={styles.headerLogo}
                  resizeMode="contain"
                />
              </View>
            )}
            <Text style={[styles.headerTitle, { color: colors.text }]}>{title || 'Tzotzil Bible'}</Text>
          </View>
          {headerRight ? <View style={styles.headerRight}>{headerRight}</View> : null}
          <IconButton
            icon="menu"
            iconColor={colors.system}
            size={28}
            onPress={() => setMenuVisible(true)}
          />
        </View>

        <View style={styles.content}>
          {children}
        </View>
      </SafeAreaView>

      <Modal
        visible={menuVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setMenuVisible(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setMenuVisible(false)}
        >
          <View style={[styles.menuContainer, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={styles.menuHeader}>
              <Image
                source={require('../../assets/icon.png')}
                style={styles.menuLogo}
                resizeMode="contain"
              />
              <Text style={[styles.menuTitle, { color: colors.text }]}>Tzotzil Bible</Text>
            </View>
            <View style={[styles.menuDivider, { backgroundColor: colors.border }]} />
            {menuItems.map((item) => {
              const active = isActive(item);
              return (
                <TouchableOpacity
                  key={item.name}
                  style={[
                    styles.menuItem,
                    active && { backgroundColor: colors.accentSoft, borderWidth: 1, borderColor: colors.accent },
                  ]}
                  onPress={() => handleNavigate(item)}
                >
                  {item.image ? (
                    <Image
                      source={item.image}
                      style={styles.menuItemImage}
                      resizeMode="cover"
                    />
                  ) : (
                    <MaterialCommunityIcons
                      name={item.icon as any}
                      size={24}
                      color={active ? colors.accent : colors.textMuted}
                    />
                  )}
                  <Text style={[
                    styles.menuItemText,
                    { color: active ? colors.accent : colors.text },
                    active && styles.menuItemTextActive,
                  ]}>
                    {item.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
            <View style={styles.menuFooter}>
              <Text style={[styles.menuFooterText, { color: colors.textMuted }]}>
                by <Text style={{ color: colors.system, fontWeight: '700' }}>Chyrris Technologies</Text>
              </Text>
            </View>
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    overflow: 'hidden',
  },
  logoContainer: {
    marginLeft: 12,
    marginRight: 8,
  },
  headerLogo: {
    width: 32,
    height: 32,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginLeft: 4,
    flexShrink: 1,
  },
  headerRight: {
    marginLeft: 8,
    marginRight: 2,
  },
  content: {
    flex: 1,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  menuContainer: {
    width: width * 0.85,
    maxWidth: 350,
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 1,
    padding: 24,
  },
  menuHeader: {
    alignItems: 'center',
    marginBottom: 20,
  },
  menuLogo: {
    width: 60,
    height: 60,
  },
  menuTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    marginTop: 12,
    letterSpacing: 0.5,
  },
  menuDivider: {
    height: 1,
    marginBottom: 16,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 12,
    marginBottom: 6,
    minHeight: 52,
  },
  menuItemImage: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: 'rgba(212, 175, 55, 0.7)',
    marginLeft: -3,
    marginRight: -3,
  },
  menuItemText: {
    fontSize: 17,
    marginLeft: 16,
  },
  menuItemTextActive: {
    fontWeight: 'bold',
  },
  menuFooter: {
    marginTop: 20,
    alignItems: 'center',
  },
  menuFooterText: {
    fontSize: 12,
  },
});
