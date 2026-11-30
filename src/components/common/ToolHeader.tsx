import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { ChevronRight } from 'lucide-react-native';
import { useTheme } from '../../context/ThemeContext';
import { FONT_FAMILY } from '../../theme/typography';
import { radius, spacing } from '../../theme/tokens';

interface ToolHeaderProps {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  leftAction?: React.ReactNode;
}

export const ToolHeader: React.FC<ToolHeaderProps> = ({
  title,
  subtitle,
  onBack,
  leftAction,
}) => {
  const navigation = useNavigation<any>();
  const { colors } = useTheme();

  return (
    <View
      style={[
        styles.header,
        { backgroundColor: colors.surface, borderBottomColor: colors.border },
      ]}
    >
      <TouchableOpacity
        style={[styles.backBtn, { backgroundColor: colors.surfaceVariant }]}
        onPress={onBack || (() => navigation.goBack())}
        activeOpacity={0.75}
      >
        <ChevronRight size={22} color={colors.text} />
      </TouchableOpacity>

      <View style={styles.centerCol}>
        <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text
            style={[styles.subtitle, { color: colors.textLight }]}
            numberOfLines={1}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>

      {leftAction ? (
        <View style={styles.leftSlot}>{leftAction}</View>
      ) : (
        <View style={styles.spacer} />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerCol: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  title: {
    fontSize: 16,
    fontFamily: FONT_FAMILY.bold,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 11.5,
    fontFamily: FONT_FAMILY.regular,
    textAlign: 'center',
    marginTop: 2,
  },
  leftSlot: {
    minWidth: 38,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  spacer: {
    width: 38,
  },
});

export default ToolHeader;
