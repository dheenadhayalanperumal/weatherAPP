import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { useDispatch } from 'react-redux';
import { View } from 'react-native';
import * as SystemUI from 'expo-system-ui';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fetchWeatherForCurrentLocation } from './actions/weatherActions';
import Home from './component/Home';
import { DialogProvider } from './component/AppDialog';
import { colors } from './theme';

export default function App() {
  const dispatch = useDispatch();
  const insets = useSafeAreaInsets();

  useEffect(() => {
    // Home is always the weather where the user is: the first launch asks for
    // location permission, and without it Home asks for location access (or
    // offers "Search for a city") instead of showing an error.
    dispatch(fetchWeatherForCurrentLocation());
  }, [dispatch]);

  useEffect(() => {
    // Paints the native window behind the React tree, so rotation and
    // over-scroll never flash a white band at the edges.
    SystemUI.setBackgroundColorAsync(colors.canvas).catch(() => {});
  }, []);

  return (
    // The sky runs edge to edge under the status and gesture bars (edge-to-edge
    // is on for API 36), so vertical insets are applied inside each screen.
    // Horizontal insets still matter for a notched phone in landscape.
    <View
      style={{
        flex: 1,
        backgroundColor: colors.canvas,
        paddingLeft: insets.left,
        paddingRight: insets.right,
      }}
    >
      <DialogProvider>
        <Home />
      </DialogProvider>
      {/* Every V2 screen is light-on-photo, so the system icons are always light. */}
      <StatusBar style="light" />
    </View>
  );
}
