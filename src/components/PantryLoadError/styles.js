import styled from 'styled-components/native';

export const ErrorPanel = styled.View`
    width: 100%;
    align-items: center;
    padding: 24px 20px;
    border-radius: 20px;
    background-color: ${({theme}) => theme.colors.white[200]};
`;

export const ErrorSymbol = styled.Text.attrs({accessible: false})`
    width: 40px;
    height: 40px;
    border-radius: 20px;
    overflow: hidden;
    text-align: center;
    line-height: 40px;
    padding-top: 2px;
    background-color: ${({theme}) => theme.colors.primary[200]};
    color: ${({theme}) => theme.colors.primary.Green};
    font-family: ${({theme}) => theme.fonts.families.poppins.bold};
    font-size: 24px;
`;

export const LoadError = styled.Text`
    margin-top: 14px;
    max-width: 300px;
    text-align: center;
    color: ${({theme}) => theme.colors.black.Black};
    font-family: ${({theme}) => theme.fonts.families.poppins.medium};
    font-size: ${({theme}) => 16 * theme.fonts.scale}px;
    line-height: ${({theme}) => 23 * theme.fonts.scale}px;
`;

export const ErrorHint = styled.Text`
    margin-top: 8px;
    max-width: 300px;
    text-align: center;
    color: ${({theme}) => theme.colors.black[400]};
    font-family: ${({theme}) => theme.fonts.families.inter.regular};
    font-size: ${({theme}) => 13 * theme.fonts.scale}px;
    line-height: ${({theme}) => 20 * theme.fonts.scale}px;
`;

export const RetryButton = styled.TouchableOpacity.attrs({activeOpacity: 0.72})`
    margin-top: 20px;
    min-height: 46px;
    max-width: 100%;
    padding: 12px 24px;
    align-items: center;
    justify-content: center;
    border-radius: 16px;
    background-color: ${({theme}) => theme.colors.primary.Green};
`;

export const RetryText = styled.Text`
    text-align: center;
    color: ${({theme}) => theme.colors.white[100]};
    font-family: ${({theme}) => theme.fonts.families.inter.medium};
    font-size: ${({theme}) => 14 * theme.fonts.scale}px;
`;
