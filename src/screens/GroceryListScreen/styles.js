import {Animated} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import styled from 'styled-components/native';

export const Screen = styled(SafeAreaView)`
    flex: 1;
    background-color: #f9f9f9;
`;

export const Content = styled.View`
    flex: 1;
    padding-top: 28px;
`;

export const Header = styled.View`
    padding: 0 20px;
    gap: 30px;
`;

export const TitleRow = styled.View`
    flex-direction: row;
    align-items: center;
    justify-content: center;
    gap: 10px;
`;

export const ColorCircle = styled.View`
    width: 40px;
    height: 40px;
    border-radius: 20px;
    background-color: ${({$color}) => $color || '#1e2b5e'};
`;

export const Title = styled.Text`
    color: ${({theme}) => theme.colors.black.Black};
    font-family: ${({theme}) => theme.fonts.families.poppins.medium};
    font-size: ${({theme}) => 24 * theme.fonts.scale}px;
`;

export const TitleBlock = styled.View`
    justify-content: center;
`;

export const PantryIndicator = styled.Text`
  max-width: 245px;
  color: ${({theme}) => theme.colors.black[300]};
  font-family: ${({theme}) => theme.fonts.families.inter.regular};
  font-size: ${({theme}) => 12 * theme.fonts.scale}px;
`;

export const CategoryScroll = styled.ScrollView.attrs({
    horizontal: true, showsHorizontalScrollIndicator: false, contentContainerStyle: {gap: 10, paddingRight: 20},
})`
    flex-grow: 0;
    margin-right: -20px;
`;

export const HeaderActions = styled.View`
    flex-direction: row;
    align-self: flex-end;
    gap: 14px;
`;

export const RoundButton = styled.TouchableOpacity.attrs({activeOpacity: 0.75})`
  width: 40px;
  height: 40px;
  border-radius: 20px;
  align-items: center;
  justify-content: center;
  background-color: #3DD09A;
  opacity: ${({$disabled}) => $disabled ? 0.5 : 1};
`;

export const ListScroll = styled.FlatList.attrs({
    showsVerticalScrollIndicator: false,
    alwaysBounceVertical: true,
    removeClippedSubviews: false,
    contentContainerStyle: {flexGrow: 1, paddingTop: 20, paddingHorizontal: 20, paddingBottom: 28},
})`
    flex: 1;
`;

export const ListSection = styled.View`
    gap: 16px;
    margin-bottom: ${({$collapsed}) => $collapsed ? 20 : 16}px;
`;

export const ListRow = styled.View`
    margin-bottom: ${({$last}) => $last ? 20 : 9}px;
`;

export const ListHeading = styled.View`
    min-height: 31px;
    margin-horizontal: 15px;
    padding-bottom: 6px;
    border-bottom-width: 1px;
    border-bottom-color: #c1c1c1;
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
`;

export const EstimateBox = styled.TouchableOpacity.attrs({activeOpacity: 0.85})`
  min-height: 58px;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 8px 16px;
  border-width: 1px;
  border-color: ${({theme}) => theme.colors.white[200]};
  border-radius: 12px;
  background-color: ${({theme}) => theme.colors.white[100]};
  shadow-color: ${({theme}) => theme.colors.black.Black};
  shadow-offset: 0px 0px;
  shadow-opacity: 0.18;
  shadow-radius: 3px;
  elevation: 1;
`;

export const EstimateCopy = styled.View`
    min-width: 0;
    flex: 1;
    gap: 2px;
`;

export const EstimateTitle = styled.Text`
    color: ${({theme}) => theme.colors.black.Black};
    font-family: ${({theme}) => theme.fonts.families.inter.medium};
    font-size: ${({theme}) => theme.fonts.sizes['1']}px;
`;

export const EstimatePrice = styled.Text`
    color: ${({theme}) => theme.colors.black.Black};
    font-family: ${({theme}) => theme.fonts.families.inter.bold};
    font-size: ${({theme}) => theme.fonts.sizes['2']}px;
`;

export const EstimateAmount = styled.View`
    align-items: flex-end;
`;

export const EstimatePriceLabel = styled.Text`
  color: ${({theme}) => theme.colors.black[300]};
  font-family: ${({theme}) => theme.fonts.families.inter.medium};
  font-size: ${({theme}) => theme.fonts.sizes['0']}px;
`;

export const EstimateDetail = styled.Text`
  color: ${({theme}) => theme.colors.black[300]};
  font-family: ${({theme}) => theme.fonts.families.inter.regular};
  font-size: ${({theme}) => theme.fonts.sizes['0']}px;
`;

export const EstimateSuggestionOptions = styled.View`
    gap: 8px;
`;

export const EstimateDisclaimer = styled.View`
  align-items: center;
  justify-content: center;
  margin-bottom: 2px;
  padding: 9px 12px;
  border-width: 1px;
  border-color: ${({theme}) => theme.colors.primary[200]};
  border-radius: 10px;
  background-color: ${({theme}) => theme.colors.white[100]};
`;

export const EstimateDisclaimerText = styled.Text`
    color: ${({theme}) => theme.colors.black[300]};
    font-family: ${({theme}) => theme.fonts.families.inter.medium};
    font-size: ${({theme}) => theme.fonts.sizes['0']}px;
    text-align: center;
`;

export const EstimateSuggestionOption = styled.TouchableOpacity.attrs({activeOpacity: 0.75})`
    min-height: 48px;
    justify-content: center;
    padding: 9px 14px;
    border: 1px solid ${({$selected, theme}) => $selected ? theme.colors.primary.Green : theme.colors.white[200]};
    border-radius: 12px;
    opacity: ${({disabled}) => disabled ? 0.55 : 1};
    background-color: ${({theme}) => theme.colors.white[100]};
`;

export const EstimateSuggestionOptionTitle = styled.Text`
  color: ${({theme}) => theme.colors.black.Black};
  font-family: ${({theme}) => theme.fonts.families.inter.medium};
  font-size: ${({theme}) => theme.fonts.sizes['1']}px;
`;

export const EstimateSuggestionOptionDetail = styled.Text`
  margin-top: 2px;
  color: ${({theme}) => theme.colors.black[300]};
  font-family: ${({theme}) => theme.fonts.families.inter.regular};
  font-size: ${({theme}) => theme.fonts.sizes['0']}px;
`;

export const EstimateMissingAction = styled.TouchableOpacity.attrs({activeOpacity: 0.7})``;

export const EstimateMissingText = styled.Text`
  color: ${({theme}) => theme.colors.primary[700]};
  font-family: ${({theme}) => theme.fonts.families.inter.medium};
  font-size: ${({theme}) => theme.fonts.sizes['0']}px;
  text-decoration-line: underline;
`;

export const ListName = styled.Text`
  flex: 1;
  color: ${({theme}) => theme.colors.black.Black};
  font-family: ${({theme}) => theme.fonts.families.inter.bold};
  font-size: ${({theme}) => 16 * theme.fonts.scale}px;
`;

export const ListActions = styled.View`
  flex-direction: row;
  align-items: center;
  gap: 20px;
`;

export const IconButton = styled.TouchableOpacity.attrs({activeOpacity: 0.7})`
  width: 24px;
  height: 24px;
  align-items: center;
  justify-content: center;
`;

export const Chevron = styled(Animated.View)``;

export const SelectionBar = styled.View`
  flex-direction: row;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  margin-horizontal: 15px;
`;
export const SelectionButton = styled.TouchableOpacity.attrs({activeOpacity: 0.72})`
    min-height: 34px;
    justify-content: center;
    padding: 6px 12px;
    border-radius: 10px;
    background-color: ${({$confirm, theme}) => $confirm ? theme.colors.danger[600] : theme.colors.white[200]};
`;
export const SelectionButtonText = styled.Text`
    color: ${({$confirm, theme}) => $confirm ? theme.colors.white[100] : theme.colors.black.Black};
    font-family: ${({theme}) => theme.fonts.families.inter.medium};
    font-size: ${({theme}) => 12 * theme.fonts.scale}px;
`;
export const SelectionHint = styled.Text`
  flex: 1;
  color: ${({theme}) => theme.colors.black[300]};
  font-family: ${({theme}) => theme.fonts.families.inter.regular};
  font-size: ${({theme}) => 12 * theme.fonts.scale}px;
`;

export const EmptyText = styled.Text`
  color: ${({theme}) => theme.colors.black[300]};
  font-family: ${({theme}) => theme.fonts.families.inter.regular};
  font-size: ${({theme}) => 14 * theme.fonts.scale}px;
  text-align: center;
  margin-top: 8px;
`;

export const StatusText = styled.Text`
    color: ${({theme}) => theme.colors.black[300]};
    font-family: ${({theme}) => theme.fonts.families.inter.regular};
    font-size: ${({theme}) => 14 * theme.fonts.scale}px;
    text-align: center;
    margin-top: 20px;
`;

export const RetryButton = styled.TouchableOpacity.attrs({activeOpacity: 0.72})`
  align-self: center;
  margin-top: 12px;
  padding: 10px 16px;
  border-radius: 10px;
  background-color: ${({theme}) => theme.colors.primary[200]};
`;

export const RetryText = styled.Text`
  color: ${({theme}) => theme.colors.black.Black};
  font-family: ${({theme}) => theme.fonts.families.inter.medium};
  font-size: ${({theme}) => 14 * theme.fonts.scale}px;
`;
