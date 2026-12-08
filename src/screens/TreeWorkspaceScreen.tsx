import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Rect, Text as SvgText } from 'react-native-svg';

import type { HonoClient } from '../api/honoClient';
import type { SessionState } from '../auth/sessionStore';

export interface TreeWorkspaceScreenProps {
  session: SessionState;
  /** Hono backend client (already sends `Authorization: Bearer <geoadmin_jwt>`). */
  honoClient: HonoClient;
  onSignOut: () => void;
}

/**
 * Authenticated shell for the genealogy workspace.
 *
 * Wave 2 mounts the shared `familytree-common` layout + draft-graph core and the
 * interactive anchor ("điểm neo") canvas here; this screen only provides the
 * frame, the session header and the SVG canvas region.
 */
export function TreeWorkspaceScreen({ session, honoClient, onSignOut }: TreeWorkspaceScreenProps) {
  const displayName = session.user?.fullname || session.user?.username || 'người dùng';
  const isDemo = session.mode === 'demo';

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text style={styles.title}>Gia phả</Text>
          <Text style={styles.subtitle}>
            {displayName}
            {isDemo ? ' · chế độ demo ngoại tuyến' : ''}
          </Text>
        </View>
        <Pressable style={styles.signOut} onPress={onSignOut} accessibilityRole="button">
          <Text style={styles.signOutText}>Đăng xuất</Text>
        </Pressable>
      </View>

      {isDemo ? (
        <View style={styles.demoBanner}>
          <Text style={styles.demoBannerText}>
            Chế độ xem trước ngoại tuyến: không có JWT geoadmin_strapi, FamilyTree backend chưa gọi
            được.
          </Text>
        </View>
      ) : null}

      <View style={styles.canvas}>
        <Svg width="100%" height="100%" viewBox="0 0 320 240">
          <Rect x="0" y="0" width="320" height="240" fill="#F8FAFC" />
          <Line x1="0" y1="60" x2="320" y2="60" stroke="#E2E8F0" strokeWidth="1" />
          <Line x1="0" y1="120" x2="320" y2="120" stroke="#E2E8F0" strokeWidth="1" />
          <Line x1="0" y1="180" x2="320" y2="180" stroke="#E2E8F0" strokeWidth="1" />
          <Rect
            x="120"
            y="20"
            width="80"
            height="30"
            rx="6"
            fill="#DBEAFE"
            stroke="#1D4ED8"
            strokeWidth="1.5"
          />
          <SvgText x="160" y="40" fontSize="11" fill="#1D4ED8" textAnchor="middle">
            Ông / Bà
          </SvgText>
          <Line x1="160" y1="50" x2="160" y2="86" stroke="#94A3B8" strokeWidth="1.5" />
          <Rect
            x="120"
            y="86"
            width="80"
            height="30"
            rx="6"
            fill="#DCFCE7"
            stroke="#15803D"
            strokeWidth="1.5"
          />
          <SvgText x="160" y="106" fontSize="11" fill="#15803D" textAnchor="middle">
            Cha / Mẹ
          </SvgText>
          <Line x1="160" y1="116" x2="160" y2="146" stroke="#94A3B8" strokeWidth="1.5" />
          <Line x1="96" y1="146" x2="224" y2="146" stroke="#94A3B8" strokeWidth="1.5" />
          <Line x1="96" y1="146" x2="96" y2="164" stroke="#94A3B8" strokeWidth="1.5" />
          <Line x1="224" y1="146" x2="224" y2="164" stroke="#94A3B8" strokeWidth="1.5" />
          <Rect x="60" y="164" width="72" height="28" rx="6" fill="#FEF3C7" stroke="#B45309" />
          <SvgText x="96" y="183" fontSize="10" fill="#B45309" textAnchor="middle">
            Con 1
          </SvgText>
          <Rect x="188" y="164" width="72" height="28" rx="6" fill="#FEF3C7" stroke="#B45309" />
          <SvgText x="224" y="183" fontSize="10" fill="#B45309" textAnchor="middle">
            Con 2
          </SvgText>
          <Circle cx="196" cy="101" r="4" fill="#1D4ED8" />
        </Svg>
      </View>

      <Text style={styles.note}>
        Khung canvas SVG sẵn sàng cho lõi bố cục `familytree-common` và các điểm neo (thêm vợ/chồng,
        thêm con) ở Wave 2.
      </Text>
      <Text style={styles.note}>FamilyTree API: {honoClient.baseUrl}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F1F5F9', padding: 16 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerText: { flex: 1 },
  title: { fontSize: 22, fontWeight: '700', color: '#0F172A' },
  subtitle: { fontSize: 13, color: '#475569', marginTop: 2 },
  signOut: {
    borderWidth: 1,
    borderColor: '#CBD5E0',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#FFFFFF',
  },
  signOutText: { fontSize: 13, fontWeight: '600', color: '#1D4ED8' },
  demoBanner: {
    marginTop: 12,
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#F59E0B',
    borderRadius: 8,
    padding: 10,
  },
  demoBannerText: { fontSize: 12, color: '#92400E' },
  canvas: {
    flex: 1,
    marginTop: 14,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  note: { fontSize: 11, color: '#64748B', marginTop: 10, lineHeight: 16 },
});
