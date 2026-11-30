import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { MessageCircleQuestion, UserCheck } from 'lucide-react-native';
import { useTheme } from '../../../context/ThemeContext';
import { spacing, radius } from '../../../theme/tokens';
import { FONT_FAMILY } from '../../../theme/typography';

export type TabType = 'qna' | 'my_questions';

interface Props {
  activeTab: TabType;
  onChangeTab: (tab: TabType) => void;
}

const InteractionTabs = ({ activeTab, onChangeTab }: Props) => {
  const { colors } = useTheme();
  const currentTab: TabType = activeTab === 'my_questions' ? 'my_questions' : 'qna';

  const renderTab = (id: TabType, label: string, Icon: any) => {
    const isActive = currentTab === id;
    return (
      <TouchableOpacity
        style={[
          styles.tab,
          isActive && [styles.activeTabShadow, { backgroundColor: colors.primary }],
        ]}
        onPress={() => onChangeTab(id)}
        activeOpacity={0.8}
      >
        <Icon color={isActive ? colors.textOnPrimary : colors.textLight} size={17} />
        <Text
          style={[
            styles.tabText,
            {
              color: isActive ? colors.textOnPrimary : colors.textLight,
              fontFamily: isActive ? FONT_FAMILY.bold : FONT_FAMILY.medium,
            },
          ]}
        >
          {label}
        </Text>
      </TouchableOpacity>
    );
  };

  return (
    <View style={[styles.outerWrap, { backgroundColor: colors.background }]}>
      <View style={[styles.container, { backgroundColor: colors.surfaceVariant }]}>
        {renderTab('qna', 'پرسش و پاسخ', MessageCircleQuestion)}
        {renderTab('my_questions', 'پرسش‌های من', UserCheck)}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  outerWrap: {
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.md,
  },
  container: {
    flexDirection: 'row-reverse',
    borderRadius: radius.full,
    padding: 4,
    gap: 4,
  },
  tab: {
    flex: 1,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 9,
    borderRadius: radius.full,
    gap: 6,
  },
  activeTabShadow: {
    elevation: 1,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
  },
  tabText: {
    fontSize: 13,
  },
});

export default InteractionTabs;
