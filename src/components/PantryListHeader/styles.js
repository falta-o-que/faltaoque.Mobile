import styled from 'styled-components/native';
import {AddUserIcon} from '../../assets/icons/export';

export const Header = styled.View`
    min-height: 48px;
    padding-horizontal: 48px;
    align-items: center;
    justify-content: center;
`;

export const InviteAction = styled.TouchableOpacity.attrs({activeOpacity: 0.65})`
    position: absolute;
    right: 0;
    width: 48px;
    height: 48px;
    align-items: center;
    justify-content: center;
`;

export const InviteIcon = styled(AddUserIcon).attrs(({theme}) => ({
    color: theme.colors.primary.Green, size: 22,
}))``;
