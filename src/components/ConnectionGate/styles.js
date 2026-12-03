import styled from 'styled-components/native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {RetryButton as BaseRetryButton, RetryText as BaseRetryText} from '../PantryLoadError/styles';

export const RetryButton = styled(BaseRetryButton)`
    width: 100%;
    max-width: 340px;
    height: ${({theme}) => 52 * Math.max(1, theme.fonts.scale)}px;
    padding: 0 42px;
`;
export const RetryText = styled(BaseRetryText).attrs({
    numberOfLines: 1, adjustsFontSizeToFit: true, minimumFontScale: 0.85,
})`
    line-height: ${({theme}) => 20 * theme.fonts.scale}px;
`;

export const Body = styled.View`flex: 1;`;
export const Screen = styled(SafeAreaView)`
    flex: 1;
    background-color: ${({theme}) => theme.colors.white[100]};
`;
export const Content = styled.ScrollView.attrs({
    contentContainerStyle: {
        flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: 32,
    }
})`flex: 1;`;
export const Mark = styled.Text.attrs({accessible: false})`
    width: 72px;
    height: 72px;
    border-radius: 36px;
    overflow: hidden;
    text-align: center;
    line-height: 72px;
    padding-top: 3px;
    background-color: ${({theme}) => theme.colors.primary[200]};
    color: ${({theme}) => theme.colors.primary.Green};
    font-family: ${({theme}) => theme.fonts.families.poppins.bold};
    font-size: 36px;
`;
export const Title = styled.Text`
    margin-top: 24px;
    max-width: 380px;
    text-align: center;
    color: ${({theme}) => theme.colors.black.Black};
    font-family: ${({theme}) => theme.fonts.families.poppins.medium};
    font-size: ${({theme}) => 24 * theme.fonts.scale}px;
`;
export const Description = styled.Text`
    margin-top: 16px;
    max-width: 340px;
    text-align: center;
    color: ${({theme}) => theme.colors.black[400]};
    font-family: ${({theme}) => theme.fonts.families.inter.regular};
    font-size: ${({theme}) => 14 * theme.fonts.scale}px;
    line-height: ${({theme}) => 22 * theme.fonts.scale}px;
`;
