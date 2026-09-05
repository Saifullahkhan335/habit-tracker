import Ionicons from '@react-native-vector-icons/ionicons';
import { useTheme } from '../state/ThemeContext';

// The "this row pushes a screen" affordance. Centralized so the disclosure
// arrow stays identical across every list row in the app.
export default function NavChevron() {
  const { colors } = useTheme();
  return <Ionicons name="chevron-forward" size={18} color={colors.textFaint} />;
}
