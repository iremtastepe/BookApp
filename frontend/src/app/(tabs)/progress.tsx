// İlerlemen sekmesi: Genel Bakış (varsayilan), Hedefler, İstatistikler ve Başarılar alt sayfalari.
// Baska ekrandan belirli bir alt sayfayla acmak icin: /progress?tab=goals (degerler: overview, goals, stats,
// achievements). Hedefler'i hedef karti acik acmak icin ayrica edit=<zaman> verilir.

import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AchievementsPage } from '../../components/progress/AchievementsPage';
import { GoalsPage } from '../../components/progress/GoalsPage';
import { OverviewPage } from '../../components/progress/OverviewPage';
import { ProgressHeader, ProgressTab, toProgressTab } from '../../components/progress/ProgressHeader';
import { StatisticsPage } from '../../components/progress/StatisticsPage';
import { colors } from '../../theme/colors';

export default function ProgressScreen() {
  const params = useLocalSearchParams<{ tab?: string; edit?: string; at?: string }>();
  const [tab, setTab] = useState<ProgressTab>(toProgressTab(params.tab));
  // Yalnizca yeni gelen "hedefi duzenle" istegi Hedefler'e iletilir; elle sekme degistirince unutulur
  // (yoksa Hedefler'e her donuste hedef karti yeniden acilirdi).
  const [editRequest, setEditRequest] = useState(params.edit);

  // Ayni sekmeyle yeniden gelinse de (orn. Ana Sayfa'dan ikinci kez "Hedefi Düzenle") istenen sayfa acilsin.
  const requestKey = `${params.tab ?? ''}|${params.edit ?? ''}|${params.at ?? ''}`;
  const [seenRequest, setSeenRequest] = useState(requestKey);
  if (requestKey !== seenRequest) {
    setSeenRequest(requestKey);
    if (params.tab !== undefined) setTab(toProgressTab(params.tab));
    setEditRequest(params.edit);
  }

  function selectTab(next: ProgressTab) {
    setTab(next);
    setEditRequest(undefined);
  }

  const header = <ProgressHeader tab={tab} onTab={selectTab} />;

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      {tab === 'overview' ? <OverviewPage header={header} onOpenGoals={() => selectTab('goals')} onOpenStats={() => selectTab('stats')} /> : null}
      {tab === 'goals' ? <GoalsPage header={header} edit={editRequest} /> : null}
      {tab === 'stats' ? <StatisticsPage header={header} /> : null}
      {tab === 'achievements' ? <AchievementsPage header={header} /> : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
});
