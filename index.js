/**
 * @format
 */

import { AppRegistry, I18nManager, Text, TextInput, Platform, StyleSheet } from 'react-native';
import React from 'react';
import { FONT_FAMILY } from './src/theme/typography';

// Enforce standard LTR view coordinate system so Android React Native doesn't flip icons/containers
I18nManager.allowRTL(false);
I18nManager.forceRTL(false);

const DEFAULT_FONT = FONT_FAMILY.regular;

// 1. Monkey patch React Native Text and TextInput modules for React 19 compatibility
try {
  const TextModule = require('react-native/Libraries/Text/Text');
  const OriginalText = TextModule.default;
  if (OriginalText && !OriginalText.__isKitayarWrapped) {
    const WrappedText = (props) => {
      let style = props.style;
      const flat = style ? StyleSheet.flatten(style) : null;
      if (!flat || !flat.fontFamily || flat.fontFamily === 'IRANSansX' || flat.fontFamily === 'sans-serif') {
        const isBold = flat && (flat.fontWeight === 'bold' || flat.fontWeight === '700' || flat.fontWeight === '800' || flat.fontWeight === '900');
        const isMedium = flat && (flat.fontWeight === '500' || flat.fontWeight === '600');
        const resolvedFont = isBold ? FONT_FAMILY.bold : isMedium ? FONT_FAMILY.medium : FONT_FAMILY.regular;
        style = [style, { fontFamily: resolvedFont }];
      }
      return React.createElement(OriginalText, { ...props, style });
    };
    WrappedText.__isKitayarWrapped = true;
    WrappedText.displayName = 'Text';
    TextModule.default = WrappedText;
  }
} catch (e) {
  console.warn('[Kitayar Font] Could not wrap Text module:', e);
}

try {
  const TextInputModule = require('react-native/Libraries/Components/TextInput/TextInput');
  const OriginalTextInput = TextInputModule.default;
  if (OriginalTextInput && !OriginalTextInput.__isKitayarWrapped) {
    const WrappedTextInput = React.forwardRef((props, ref) => {
      let style = props.style;
      const flat = style ? StyleSheet.flatten(style) : null;
      if (!flat || !flat.fontFamily || flat.fontFamily === 'IRANSansX' || flat.fontFamily === 'sans-serif') {
        const isBold = flat && (flat.fontWeight === 'bold' || flat.fontWeight === '700' || flat.fontWeight === '800' || flat.fontWeight === '900');
        const isMedium = flat && (flat.fontWeight === '500' || flat.fontWeight === '600');
        const resolvedFont = isBold ? FONT_FAMILY.bold : isMedium ? FONT_FAMILY.medium : FONT_FAMILY.regular;
        style = [style, { fontFamily: resolvedFont }];
      }
      return React.createElement(OriginalTextInput, { ...props, style, ref });
    });
    WrappedTextInput.__isKitayarWrapped = true;
    WrappedTextInput.displayName = 'TextInput';
    TextInputModule.default = WrappedTextInput;
  }
} catch (e) {
  console.warn('[Kitayar Font] Could not wrap TextInput module:', e);
}

// Default Persian typography and natural right-aligned text
if (Text.defaultProps == null) {
  Text.defaultProps = {};
}
Text.defaultProps.style = [
  { fontFamily: DEFAULT_FONT, textAlign: 'right', writingDirection: 'rtl' },
  Text.defaultProps.style,
];

if (TextInput.defaultProps == null) {
  TextInput.defaultProps = {};
}
TextInput.defaultProps.style = [
  { fontFamily: DEFAULT_FONT, textAlign: 'right', writingDirection: 'rtl' },
  TextInput.defaultProps.style,
];

import App from './App';

import { name as appName } from './app.json';
import { getMessaging, setBackgroundMessageHandler } from '@react-native-firebase/messaging';

// ثبت دریافت پیام‌های پوش در حالت پس‌زمینه / بسته بودن اپ
try {
  const messaging = getMessaging();
  setBackgroundMessageHandler(messaging, async (remoteMessage) => {
    console.log('[Kitayar FCM Background Message]:', remoteMessage);
  });
} catch (e) {
  console.warn('Failed to register background message handler:', e);
}

AppRegistry.registerComponent(appName, () => App);
