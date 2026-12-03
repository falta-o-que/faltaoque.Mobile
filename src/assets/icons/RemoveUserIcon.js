import Svg, { Circle, Path } from 'react-native-svg';

export default function RemoveUserIcon({ size = 24, color = '#1C274C' }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="10" cy="6" r="4" strokeWidth={1.5} stroke={color} />
      <Path d="M20.4142 11.4142L19 10M19 10L17.5858 8.5858M19 10L20.4142 8.58579M19 10L17.5858 11.4142" strokeWidth={1.5} strokeLinecap="round" stroke={color} />
      <Path d="M17.9975 18C18 17.8358 18 17.669 18 17.5C18 15.0147 14.4183 13 10 13C5.58172 13 2 15.0147 2 17.5C2 19.9853 2 22 10 22C12.231 22 13.8398 21.8433 15 21.5634" strokeWidth={1.5} strokeLinecap="round" stroke={color} />
    </Svg>
  );
}
