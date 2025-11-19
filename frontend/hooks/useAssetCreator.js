// Updated useAssetCreator.js hook with quantity support
// Key changes: Updated component handling and data structure

import { useState, useEffect } from 'react';
import { STEPS, DEFAULT_COMPONENTS, COMPONENT_GROUPS, getCompleteComponentList } from '../utils/constants.js';
import { generateAssetNames } from '../utils/validation.js';
import { 
    expandComponentsWithQuantity, 
    componentsToQuantityFormat, 
    mergeComponentsWithDefaults 
} from '../utils/componentQuantity.js';
import { isValidAssetName } from '../utils/fileParser.js';

// Utility function to generate Asset ID from Asset Name
const generateAssetId = (assetName) => {
    if (!assetName) return '';
    return assetName
        .replace(/\s+/g, '') // Remove all spaces
        .toUpperCase(); // Convert to uppercase
};

// Custom hook for managing asset creator state
export const useAssetCreator = () => {
    // Main state
    const [selectedSite, setSelectedSite] = useState(null);
    const [showSiteDropdown, setShowSiteDropdown] = useState(false);
    const [numAssets, setNumAssets] = useState('1');
    const [namingMethod, setNamingMethod] = useState(null);
    const [assetNames, setAssetNames] = useState([]);
    const [baseName, setBaseName] = useState('');
    const [currentAssetIndex, setCurrentAssetIndex] = useState(0);
    const [assetsConfig, setAssetsConfig] = useState([]);
    const [currentAssetType, setCurrentAssetType] = useState('');
    const [customAssetType, setCustomAssetType] = useState('');
    const [creationResults, setCreationResults] = useState(null);


    
    // Updated to use quantity format: Array of {component: string, quantity: number}
    const [selectedComponents, setSelectedComponents] = useState([]);
    const [componentGroups, setComponentGroups] = useState({});
    const [customComponents, setCustomComponents] = useState([]);
    const [newCustomComponent, setNewCustomComponent] = useState('');
    const [step, setStep] = useState(STEPS.SELECT_SITE);
    const [importMethod, setImportMethod] = useState('manual');
    const [uploadedFile, setUploadedFile] = useState(null);
    const [parsedData, setParsedData] = useState([]);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState('');
    const [parseError, setParseError] = useState('');

    // New state for header selection
    const [headerSelectionRequired, setHeaderSelectionRequired] = useState(false);
    const [availableHeaders, setAvailableHeaders] = useState([]);
    const [selectedMachineHeader, setSelectedMachineHeader] = useState('');
    const [selectedQtyHeader, setSelectedQtyHeader] = useState('');

    // Reset error when step changes
    useEffect(() => {
        setError('');
    }, [step]);

    // Initialize asset names array when number changes
    useEffect(() => {
        const num = parseInt(numAssets) || 1;
        if (num === 1) {
            setAssetNames(['']);
        } else if (namingMethod === 'unique') {
            setAssetNames(Array(num).fill(''));
        } else if (namingMethod === 'auto' && baseName) {
            const names = generateAssetNames(baseName, num);
            setAssetNames(names);
        }
    }, [numAssets, namingMethod, baseName]);

    // Set default components when asset type changes
    const setAssetTypeWithDefaults = (assetType) => {
        setCurrentAssetType(assetType);
        
        // Set default components based on asset type using quantity format
        if (assetType !== 'Other' && DEFAULT_COMPONENTS[assetType]) {
            const defaultComponentsWithQuantity = DEFAULT_COMPONENTS[assetType].map(component => ({
                component,
                quantity: 1
            }));
            setSelectedComponents(defaultComponentsWithQuantity);
        } else {
            setSelectedComponents([]);
        }
        
        // Initialize component groups with defaults
        const componentGroupsForType = COMPONENT_GROUPS[assetType] || {};
        const initialGroupSelections = {};
        
        Object.entries(componentGroupsForType).forEach(([groupName, groupConfig]) => {
            if (groupConfig.defaultSelection) {
                initialGroupSelections[groupName] = groupConfig.defaultSelection;
            }
        });
        
        setComponentGroups(initialGroupSelections);
    };

    // Add/remove components with quantity support
    const toggleComponent = (component) => {
        setSelectedComponents(prev => {
            const existingIndex = prev.findIndex(item => item.component === component);
            
            if (existingIndex >= 0) {
                // Remove component
                return prev.filter((_, index) => index !== existingIndex);
            } else {
                // Add component with quantity 1
                return [...prev, { component, quantity: 1 }];
            }
        });
    };

    // Update component quantity
    const updateComponentQuantity = (component, quantity) => {
        setSelectedComponents(prev => 
            prev.map(item => 
                item.component === component 
                    ? { ...item, quantity: Math.max(1, Math.min(99, parseInt(quantity) || 1)) }
                    : item
            )
        );
    };

    // Handle component group changes
    const updateComponentGroups = (groupSelections) => {
        setComponentGroups(groupSelections);
    };

    // Add custom component with quantity support
    const addCustomComponent = () => {
        if (newCustomComponent.trim() && !customComponents.includes(newCustomComponent.trim())) {
            const newComp = newCustomComponent.trim();
            setCustomComponents(prev => [...prev, newComp]);
            setSelectedComponents(prev => [...prev, { component: newComp, quantity: 1 }]);
            setNewCustomComponent('');
        }
    };

    // Handle file parsing result
    const handleFileParsed = (result) => {
        if (result.requiresHeaderSelection) {
            // Show header selection UI
            setHeaderSelectionRequired(true);
            setAvailableHeaders(result.headers || []);
            setError(result.error || 'Header selection required');
        } else if (result.assets) {
            // Direct parsing success - assets are already parsed!
            setParsedData(result.assets);
            
            // Convert parsed assets to assetsConfig format
            const configs = result.assets.map(asset => ({
                name: asset.assetName,
                assetId: generateAssetId(asset.assetName),
                type: '', // Will be configured in bulk config step
                units: 1,
                components: [],
                componentQuantities: []
            }));
            
            setAssetsConfig(configs);
            setNumAssets(result.assets.length.toString());
            setHeaderSelectionRequired(false);
        } else {
            setError('Failed to parse file');
        }
    };


    // Handle header selection completion
    const handleHeaderSelectionComplete = (machineHeader, qtyHeader) => {
        setSelectedMachineHeader(machineHeader);
        setSelectedQtyHeader(qtyHeader);
        setHeaderSelectionRequired(false);
        
        // The FileUploader component will handle re-parsing with selected headers
        // and call handleFileParsed with the new result
    };

    // Reset header selection
    const resetHeaderSelection = () => {
        setHeaderSelectionRequired(false);
        setSelectedMachineHeader('');
        setSelectedQtyHeader('');
        setAvailableHeaders([]);
    };

    // Reset form to initial state
    const resetForm = () => {
        setSelectedSite(null);
        setShowSiteDropdown(false);
        setNumAssets('1');
        setNamingMethod(null);
        setAssetNames([]);
        setBaseName('');
        setCurrentAssetIndex(0);
        setAssetsConfig([]);
        setCurrentAssetType('');
        setCustomAssetType('');
        setSelectedComponents([]);
        setComponentGroups({});
        setCustomComponents([]);
        setNewCustomComponent('');
        setStep(STEPS.SELECT_SITE);
        setImportMethod('manual');
        setUploadedFile(null);
        setParsedData([]);
        setIsLoading(false);
        setError('');
        setParseError('');
        resetHeaderSelection();
    };

    // Helper function to get complete component list including quantities
    const getCompleteComponentListWithQuantities = (assetType, groupSelections, selectedComponents) => {
        // Get default components for the asset type
        const defaultComponents = DEFAULT_COMPONENTS[assetType] || [];
        const defaultComponentsWithQuantity = defaultComponents.map(comp => ({ component: comp, quantity: 1 }));
        
        // Get grouped components
        const componentGroups = COMPONENT_GROUPS[assetType] || {};
        const groupedComponents = [];
        Object.entries(componentGroups).forEach(([groupName, groupConfig]) => {
            const selectedComponent = groupSelections[groupName] || groupConfig.defaultSelection;
            if (selectedComponent) {
                groupedComponents.push({ component: selectedComponent, quantity: 1 });
            }
        });
        
        // Merge with selected components, giving priority to selected quantities
        return mergeComponentsWithDefaults(
            [...defaultComponents, ...groupedComponents.map(g => g.component)],
            selectedComponents
        );
    };

    // Updated asset creation function for single asset configuration
    const createSingleAssetConfig = () => {
        const finalAssetType = currentAssetType === 'Other' ? customAssetType : currentAssetType;
        
        // Get complete component list with quantities
        const completeComponentList = getCompleteComponentListWithQuantities(
            finalAssetType,
            componentGroups,
            selectedComponents
        );
        
        // Convert to expanded format for backward compatibility
        const expandedComponents = expandComponentsWithQuantity(completeComponentList);
        
        const newAssetConfig = {
            name: assetNames[currentAssetIndex],
            assetId: generateAssetId(assetNames[currentAssetIndex]),
            type: finalAssetType,
            units: 1, // NEW: Default to 1 unit for single asset configuration
            components: expandedComponents,
            componentQuantities: completeComponentList
        };
        
        return newAssetConfig;
    };

    return {
        // State
        selectedSite,
        showSiteDropdown,
        numAssets,
        namingMethod,
        assetNames,
        baseName,
        currentAssetIndex,
        assetsConfig,
        currentAssetType,
        customAssetType,
        selectedComponents, // Now in quantity format
        componentGroups,
        customComponents,
        newCustomComponent,
        step,
        importMethod,
        uploadedFile,
        parsedData,
        isLoading,
        error,
        parseError,

        // Header selection state
        headerSelectionRequired,
        availableHeaders,
        selectedMachineHeader,
        selectedQtyHeader,

        // Setters
        setSelectedSite,
        setShowSiteDropdown,
        setNumAssets,
        setNamingMethod,
        setAssetNames,
        setBaseName,
        setCurrentAssetIndex,
        setAssetsConfig,
        setCustomAssetType,
        setNewCustomComponent,
        setStep,
        setImportMethod,
        setUploadedFile,
        setParsedData,
        setIsLoading,
        setError,
        setParseError,
        setSelectedMachineHeader,
        setSelectedQtyHeader,

        // Actions with quantity support
        setAssetTypeWithDefaults,
        toggleComponent,
        updateComponentQuantity, // New function for updating quantities
        updateComponentGroups,
        addCustomComponent,
        handleFileParsed,
        handleHeaderSelectionComplete,
        resetHeaderSelection,
        resetForm,
        createSingleAssetConfig, // Updated function
        
        // Utility functions
        generateAssetId,
        getCompleteComponentListWithQuantities, // New helper function

        creationResults,
        setCreationResults
    };
};