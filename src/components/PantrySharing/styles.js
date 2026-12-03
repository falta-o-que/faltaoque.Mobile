import styled from 'styled-components/native';
import {Header, Heading} from '../CreatePantryModal/styles';
import {AddUserIcon} from '../../assets/icons/export';
export const Panel = styled.View`border:1px solid ${({
  theme
}) => theme.colors.black[200]};border-radius:12px;overflow:hidden;`;
export const PanelHeader = styled.TouchableOpacity`min-height:50px;flex-direction:row;align-items:center;justify-content:space-between;padding:12px 16px;border-bottom-width:1px;border-bottom-color:${({
  theme
}) => theme.colors.white[600]};`;
export const Title = styled.Text`font-family:${({
  theme
}) => theme.fonts.families.inter.regular};font-size:${({
  theme
}) => theme.fonts.sizes['1']}px;color:${({
  theme
}) => theme.colors.primary.Green};flex-shrink:1;`;
export const MemberRow = styled.View`min-height:56px;padding:6px 12px 6px 16px;flex-direction:row;align-items:center;gap:6px;border-bottom-width:1px;border-bottom-color:${({
  theme
}) => theme.colors.white[600]};`;
export const Avatar = styled.View`width:20px;height:20px;border-radius:10px;background-color:${({
  $color
}) => $color};`;
export const Name = styled.Text`flex:1;flex-shrink:1;font-family:${({
  theme
}) => theme.fonts.families.inter.bold};font-size:${({
  theme
}) => theme.fonts.sizes['2']}px;color:${({
  theme
}) => theme.colors.black.Black};`;
export const Remove = styled.TouchableOpacity.attrs({
  activeOpacity: 0.7
})`min-width:44px;min-height:44px;align-items:center;justify-content:center;opacity:${({
  disabled
}) => disabled ? 0.45 : 1};`;
export const Hint = styled.Text`text-align:center;line-height:${({theme}) => 20 * theme.fonts.scale}px;font-family:${({
  theme
}) => theme.fonts.families.inter.regular};font-size:${({
  theme
}) => theme.fonts.sizes['1']}px;color:${({
  theme
}) => theme.colors.black[400]};`;
export const Error = styled(Hint)`color:${({
  theme
}) => theme.colors.danger[600]};`;
export const Body = styled.View`padding:16px;gap:12px;`;
export const Link = styled.TouchableOpacity.attrs({
  activeOpacity: 0.7
})`min-height:44px;justify-content:center;`;
export const LinkText = styled(Title)`text-align:center;`;

export const LeaveAction = styled.TouchableOpacity.attrs({activeOpacity: 0.7, accessibilityRole: 'button'})`
    min-height: 44px;
    align-items: center;
    justify-content: center;
    padding: 8px 16px;
    background-color: ${({theme}) => theme.colors.white[200]};
    opacity: ${({disabled}) => disabled ? 0.5 : 1};
`;

export const LeaveLabel = styled(LinkText)`
    color: ${({theme}) => theme.colors.danger[600]};
    font-family: ${({theme}) => theme.fonts.families.inter.medium};
`;

export const RevokeAction = styled(LeaveAction)`
    align-self: center;
    max-width: 100%;
    border: 1px solid ${({theme}) => theme.colors.white[600]};
    border-radius: 12px;
    background-color: ${({theme}) => theme.colors.white[100]};
`;

export const RevokeLabel = styled(LeaveLabel)`
    color: ${({theme}) => theme.colors.black[500]};
`;
export const Code = styled.Text`text-align:center;font-family:${({
  theme
}) => theme.fonts.families.inter.regular};font-size:${({
  theme
}) => theme.fonts.sizes['1']}px;color:${({
  theme
}) => theme.colors.black.Black};`;
export const Empty = styled(Hint)``;

export const PersonIcon = styled(AddUserIcon).attrs(({theme}) => ({
    size: 24, color: theme.colors.primary.Green,
}))``;

export const SharingContent = styled.View`
    gap: 12px;
    padding-bottom: 8px;
`;

export const InviteDetails = styled.View`
    align-items: stretch;
    gap: 6px;
    padding: 12px;
    border-radius: 12px;
    background-color: ${({theme}) => theme.colors.white[200]};
`;

export const CodeLabel = styled(Title)`
    text-align: center;
`;

export const ModalHeadingRow = styled(Header)`
    min-height: 40px;
    padding-horizontal: 46px;
    margin-bottom: 12px;
`;

export const ModalTitle = styled(Heading)`
    flex-shrink: 1;
    text-align: center;
`;

export const ClosePosition = styled.View`
    position: absolute;
    top: 0;
    right: 0;
`;
