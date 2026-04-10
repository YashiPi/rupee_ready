import React from "react";
import { ScrollView, StyleSheet, View, ViewStyle, Platform, RefreshControl as RNRefreshControl } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColors } from "@/hooks/useColors";

interface ScreenWrapperProps {
  children: React.ReactNode;
  scrollable?: boolean;
  style?: ViewStyle;
  contentContainerStyle?: ViewStyle;
  refreshControl?: React.ReactElement<typeof RNRefreshControl>;
}

export function ScreenWrapper({ children, scrollable = true, style, contentContainerStyle, refreshControl }: ScreenWrapperProps) {
  const colors = useColors();
  const insets = useSafeAreaInsets();

  const topPad = Platform.OS === "web" ? 67 : 0;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom + 80;

  if (scrollable) {
    return (
      <ScrollView
        style={[{ flex: 1, backgroundColor: colors.background }, style]}
        contentContainerStyle={[
          {
            paddingTop: topPad + 16,
            paddingBottom: bottomPad,
            paddingHorizontal: 16,
          },
          contentContainerStyle,
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={refreshControl}
      >
        {children}
      </ScrollView>
    );
  }

  return (
    <View
      style={[
        styles.fixed,
        {
          backgroundColor: colors.background,
          paddingTop: topPad + 16,
          paddingBottom: bottomPad,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  fixed: {
    flex: 1,
    paddingHorizontal: 16,
  },
});
