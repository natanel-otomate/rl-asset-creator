// Validation utilities

// Validate site selection
export const validateSiteSelection = (selectedSite) => {
    if (!selectedSite) {
        return 'Please select a site';
    }
    return null;
};

// Validate number of assets
export const validateNumAssets = (numAssets) => {
    const num = parseInt(numAssets);
    if (!num || num < 1) {
        return 'Please enter a valid number of assets (minimum 1)';
    }
    return null;
};

// Validate naming method selection
export const validateNamingMethod = (namingMethod) => {
    if (!namingMethod) {
        return 'Please select a naming method';
    }
    return null;
};

// Validate asset names array
export const validateAssetNames = (assetNames) => {
    const emptyNames = assetNames.filter(name => !name.trim());
    if (emptyNames.length > 0) {
        return 'Please fill in all asset names';
    }
    return null;
};

// Validate base name
export const validateBaseName = (baseName) => {
    if (!baseName.trim()) {
        return 'Please enter a base name';
    }
    return null;
};

// Validate single asset name
export const validateSingleAssetName = (assetName) => {
    if (!assetName?.trim()) {
        return 'Please enter an asset name';
    }
    return null;
};

// Validate asset type selection
export const validateAssetType = (currentAssetType, customAssetType) => {
    const finalAssetType = currentAssetType === 'Other' ? customAssetType : currentAssetType;
    
    if (!finalAssetType?.trim()) {
        return currentAssetType === 'Other' 
            ? 'Please enter a custom asset type' 
            : 'Please select an asset type';
    }
    return null;
};

// Validate component selection
export const validateComponents = (selectedComponents) => {
    if (selectedComponents.length === 0) {
        return 'Please select at least one component';
    }
    return null;
};

// Enhanced component group validation - automatically uses defaults when available
export const validateComponentGroups = (assetType, groupSelections = {}) => {
    const componentGroups = COMPONENT_GROUPS[assetType] || {};
    const missingRequired = [];
    
    Object.entries(componentGroups).forEach(([groupName, groupConfig]) => {
        if (groupConfig.required) {
            // Check if there's a selection OR a default available
            const hasSelection = groupSelections[groupName] || groupConfig.defaultSelection;
            if (!hasSelection) {
                missingRequired.push(groupName);
            }
        }
    });
    
    return {
        isValid: missingRequired.length === 0,
        missingRequired,
        // No success messages - just validation status
        message: missingRequired.length > 0 ? `Please configure: ${missingRequired.join(', ')}` : null
    };
};

// Generate asset names from base name and count
export const generateAssetNames = (baseName, numAssets) => {
    const names = [];
    for (let i = 1; i <= numAssets; i++) {
        const paddedNumber = i.toString().padStart(2, '0');
        const name = baseName.includes('00') 
            ? baseName.replace(/\d+/, paddedNumber)
            : `${baseName}-${paddedNumber}`;
        names.push(name);
    }
    return names;
};

// Get site display name
export const getSiteDisplayName = (site) => {
    return site?.getCellValueAsString('Site Name') || site?.name || 'Unnamed Site';
};

// Import the COMPONENT_GROUPS constant for validation
import { COMPONENT_GROUPS } from './constants.js';