import { registerRootComponent } from 'expo';
import App from './App';
import Constants from 'expo-constants';
import { startHello } from './src/lib/rvaHello';

// Counts this install on the App Users page (admin.rvastudio.in, rva-platform tools/rva-hello).
startHello('wordcross', Constants.expoConfig?.version ?? '');

registerRootComponent(App);
