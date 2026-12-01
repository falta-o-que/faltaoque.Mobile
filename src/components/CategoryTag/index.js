import {useState} from 'react';
import {useTheme} from 'styled-components/native';
import {TagIcon} from '../../assets/icons/export';
import {useAppPreferences} from '../../contexts/AppPreferencesContext';
import {Container, getTagForegroundColor, Label} from './styles';

export const CATEGORY_LABELS = {
    laticinios: 'Laticínios',
    graosCereais: 'Grãos e Cereais',
    limpeza: 'Limpeza',
    bebidas: 'Bebidas',
    hortifruti: 'Hortifruti',
    carnesAves: 'Carnes e Aves',
    padaria: 'Padaria',
    enlatados: 'Enlatados',
    docesSnacks: 'Doces e Snacks',
    higienePessoal: 'Higiene Pessoal',
    outros: 'Outros',
};

export function CategoryTag({
                                category = 'outros',
                                label,
                                selected,
                                defaultSelected = false,
                                onPress,
                                onSelectionChange,
                                variant = 'default',
                                ...props
                            }) {
    const [internalSelected, setInternalSelected] = useState(defaultSelected);
    const theme = useTheme();
    const {t} = useAppPreferences();
    const resolvedCategory = CATEGORY_LABELS[category] ? category : 'outros';
    const isControlled = selected !== undefined;
    const isSelected = isControlled ? selected : internalSelected;

    function handlePress(event) {
        const nextSelected = !isSelected;

        if (!isControlled) {
            setInternalSelected(nextSelected);
        }

        onSelectionChange?.(nextSelected);
        onPress?.(event);
    }

    return (<Container
        accessibilityRole="button"
        accessibilityState={{selected: isSelected}}
        onPress={handlePress}
        $category={resolvedCategory}
        $selected={isSelected}
        $variant={variant}
        {...props}
    >
        <TagIcon color={getTagForegroundColor(theme, resolvedCategory)}/>
        <Label $category={resolvedCategory} $variant={variant}>
            {label ?? t(`product.category.${resolvedCategory}`)}
        </Label>
    </Container>);
}

export default CategoryTag;
