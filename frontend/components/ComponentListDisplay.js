import React from 'react';
import { Box, Text } from '@airtable/blocks/ui';
import { getCompleteComponentList } from '../utils/constants.js';

export const ComponentListDisplay = ({ 
    assetType, 
    groupSelections = {},
    selectedComponents = [],
    customComponents = []
}) => {
    if (!assetType || assetType === 'Other') return null;

    const completeBaseList = getCompleteComponentList(assetType, groupSelections);
    const additionalComponents = selectedComponents.filter(comp => !completeBaseList.includes(comp));
    const allComponents = [...completeBaseList, ...additionalComponents, ...customComponents];

    if (allComponents.length === 0) return null;

    return (
        <Box marginTop={2} backgroundColor="lightGray1" padding={2} borderRadius="4px">
            <Text fontSize="small" textColor="gray">
                <strong>Complete component list:</strong> {allComponents.join(', ')}
            </Text>
        </Box>
    );
};