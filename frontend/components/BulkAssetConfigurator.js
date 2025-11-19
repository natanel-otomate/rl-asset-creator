import React, { useState, useEffect, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { Box, Button, FormField, Text, Heading, Input, useBase } from '@airtable/blocks/ui';
import { getSiteDisplayName } from '../utils/validation.js';
import { DEFAULT_COMPONENTS, COMPONENT_GROUPS, getCompleteComponentList, validateComponentGroups } from '../utils/constants.js';
import { ComponentGroupSelector } from './ComponentGroupSelector.js';

import { 
    expandComponentsWithQuantity, 
    componentsToQuantityFormat, 
    getTotalComponentCount,
    formatComponentSummary,
    validateComponentQuantities 
} from '../utils/componentQuantity.js';

// Portal container for dropdowns
const DropdownPortal = ({ children, isOpen, buttonRef, openUpward = false }) => {
    const [position, setPosition] = useState({ top: 0, left: 0, width: 0 });
    
    useEffect(() => {
        if (isOpen && buttonRef.current) {
            const updatePosition = () => {
                const rect = buttonRef.current.getBoundingClientRect();
                const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
                const scrollLeft = window.pageXOffset || document.documentElement.scrollLeft;
                
                setPosition({
                    top: openUpward ? rect.top + scrollTop - 250 : rect.bottom + scrollTop,
                    left: rect.left + scrollLeft,
                    width: rect.width
                });
            };
            
            updatePosition();
            
            const handleUpdate = () => updatePosition();
            window.addEventListener('scroll', handleUpdate, true);
            window.addEventListener('resize', handleUpdate);
            
            return () => {
                window.removeEventListener('scroll', handleUpdate, true);
                window.removeEventListener('resize', handleUpdate);
            };
        }
    }, [isOpen, buttonRef, openUpward]);
    
    if (!isOpen) return null;
    
    return createPortal(
        <div style={{
            position: 'absolute',
            top: position.top,
            left: position.left,
            width: position.width,
            zIndex: 999999,
            pointerEvents: 'auto'
        }}>
            {children}
        </div>,
        document.body
    );
};

// Multi-select dropdown component
const MultiSelectDropdown = ({ 
    options = [], 
    selected = [], // Can handle both old string[] and new {component, quantity}[] formats
    onChange, 
    placeholder = "Select options...",
    customOptions = [],
    onAddCustom,
    newCustomValue = "",
    onNewCustomChange,
    showCustomInput,
    setShowCustomInput
}) => {
    const [isOpen, setIsOpen] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [openUpward, setOpenUpward] = useState(false);
    const buttonRef = useRef(null);
    const menuRef = useRef(null);
    
    // Auto-convert old format to new format for backward compatibility
    const normalizedSelected = useMemo(() => {
        if (!selected || selected.length === 0) return [];
        
        // Check if it's already in quantity format
        if (typeof selected[0] === 'object' && selected[0].component !== undefined) {
            return selected;
        }
        
        // Convert old string format to quantity format
        return componentsToQuantityFormat(selected);
    }, [selected]);
    
    const allOptions = [...options, ...customOptions];
    
    const filteredOptions = options.filter(option => 
        option.toLowerCase().includes(searchTerm.toLowerCase())
    );
    const filteredCustomOptions = customOptions.filter(option => 
        option.toLowerCase().includes(searchTerm.toLowerCase())
    );
    
    const checkDropdownPosition = () => {
        if (!buttonRef.current) return;
        
        const buttonRect = buttonRef.current.getBoundingClientRect();
        const viewportHeight = window.innerHeight;
        const dropdownHeight = 350;
        
        const spaceBelow = viewportHeight - buttonRect.bottom;
        const spaceAbove = buttonRect.top;
        
        setOpenUpward(spaceBelow < dropdownHeight && spaceAbove > dropdownHeight);
    };
    
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (
                buttonRef.current && !buttonRef.current.contains(event.target) &&
                menuRef.current && !menuRef.current.contains(event.target)
            ) {
                setIsOpen(false);
                setSearchTerm('');
            }
        };
        
        if (isOpen) {
            document.addEventListener('mousedown', handleClickOutside);
            checkDropdownPosition();
        }
        
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, [isOpen]);
    
    // Helper functions
    const getComponentQuantity = (componentName) => {
        const selectedItem = normalizedSelected.find(item => item.component === componentName);
        return selectedItem ? selectedItem.quantity : 0;
    };
    
    const isComponentSelected = (componentName) => {
        return normalizedSelected.some(item => item.component === componentName);
    };
    
    const handleToggle = (option) => {
        const isSelected = isComponentSelected(option);
        let newSelected;
        
        if (isSelected) {
            // Remove component
            newSelected = normalizedSelected.filter(item => item.component !== option);
        } else {
            // Add component with quantity 1
            newSelected = [...normalizedSelected, { component: option, quantity: 1 }];
        }
        
        // Convert back to expanded format for backward compatibility
        const expandedFormat = expandComponentsWithQuantity(newSelected);
        onChange(expandedFormat);
    };
    
    const handleQuantityChange = (componentName, newQuantity) => {
        const quantity = Math.max(1, Math.min(99, parseInt(newQuantity) || 1));
        const newSelected = normalizedSelected.map(item => 
            item.component === componentName 
                ? { ...item, quantity } 
                : item
        );
        
        // Convert back to expanded format for backward compatibility
        const expandedFormat = expandComponentsWithQuantity(newSelected);
        onChange(expandedFormat);
    };
    
    const incrementQuantity = (componentName) => {
        const currentQuantity = getComponentQuantity(componentName);
        if (currentQuantity < 99) {
            handleQuantityChange(componentName, currentQuantity + 1);
        }
    };
    
    const decrementQuantity = (componentName) => {
        const currentQuantity = getComponentQuantity(componentName);
        if (currentQuantity > 1) {
            handleQuantityChange(componentName, currentQuantity - 1);
        }
    };
    
    const handleAddCustom = () => {
        if (newCustomValue.trim() && !allOptions.includes(newCustomValue.trim())) {
            onAddCustom(newCustomValue.trim());
            setShowCustomInput(false);
        }
    };
    
    // Calculate totals for display
    const totalSelectedItems = normalizedSelected.reduce((sum, item) => sum + item.quantity, 0);
    const totalSelectedComponents = normalizedSelected.length;
    
    return (
        <>
            <Box
                ref={buttonRef}
                onClick={() => setIsOpen(!isOpen)}
                padding={2}
                border="1px solid #d1d5db"
                borderRadius="6px"
                backgroundColor="white"
                cursor="pointer"
                minHeight="36px"
                display="flex"
                alignItems="center"
                justifyContent="space-between"
                width="100%"
            >
                <Box flex="1">
                    {normalizedSelected.length === 0 ? (
                        <Text fontSize="small" textColor="gray">{placeholder}</Text>
                    ) : (
                        <Text fontSize="small">
                            {totalSelectedComponents} type{totalSelectedComponents !== 1 ? 's' : ''} 
                            ({totalSelectedItems} total)
                        </Text>
                    )}
                </Box>
                <Text fontSize="small">▼</Text>
            </Box>
            
            <DropdownPortal isOpen={isOpen} buttonRef={buttonRef} openUpward={openUpward}>
                <div
                    ref={menuRef}
                    style={{
                        backgroundColor: 'white',
                        border: '1px solid #d1d5db',
                        borderRadius: '6px',
                        boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
                        maxHeight: '350px',
                        display: 'flex',
                        flexDirection: 'column'
                    }}
                >
                    {/* Search Input */}
                    <div style={{ padding: '8px' }}>
                        <input
                            type="text"
                            placeholder="Search components..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            style={{
                                width: '100%',
                                padding: '4px 8px',
                                border: '1px solid #d1d5db',
                                borderRadius: '4px',
                                fontSize: '12px'
                            }}
                        />
                    </div>
                    
                    {/* Options List with Quantity Controls */}
                    <div style={{ flex: 1, overflowY: 'auto', maxHeight: '200px' }}>
                        {filteredOptions.map(option => {
                            const isSelected = isComponentSelected(option);
                            const quantity = getComponentQuantity(option);
                            
                            return (
                                <div
                                    key={option}
                                    style={{
                                        padding: '8px 12px',
                                        backgroundColor: isSelected ? '#e6f3ff' : 'white',
                                        borderBottom: '1px solid #f0f0f0',
                                        fontSize: '12px'
                                    }}
                                >
                                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                        {/* Component name and checkbox */}
                                        <div 
                                            style={{ 
                                                display: 'flex', 
                                                alignItems: 'center', 
                                                flex: 1,
                                                cursor: 'pointer'
                                            }}
                                            onClick={() => handleToggle(option)}
                                        >
                                            <input
                                                type="checkbox"
                                                checked={isSelected}
                                                onChange={() => handleToggle(option)}
                                                style={{ marginRight: '8px' }}
                                            />
                                            <span>{option}</span>
                                        </div>
                                        
                                        {/* Quantity controls - only show if selected */}
                                        {isSelected && (
                                            <div 
                                                style={{ 
                                                    display: 'flex', 
                                                    alignItems: 'center', 
                                                    gap: '4px',
                                                    marginLeft: '8px'
                                                }}
                                                onClick={(e) => e.stopPropagation()}
                                            >
                                                <button
                                                    onClick={() => decrementQuantity(option)}
                                                    disabled={quantity <= 1}
                                                    style={{
                                                        width: '20px',
                                                        height: '20px',
                                                        border: '1px solid #d1d5db',
                                                        borderRadius: '3px',
                                                        backgroundColor: quantity <= 1 ? '#f3f4f6' : '#ffffff',
                                                        cursor: quantity <= 1 ? 'not-allowed' : 'pointer',
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'center',
                                                        fontSize: '12px',
                                                        color: quantity <= 1 ? '#9ca3af' : '#374151'
                                                    }}
                                                >
                                                    −
                                                </button>
                                                
                                                <input
                                                    type="text"
                                                    value={quantity}
                                                    onChange={(e) => handleQuantityChange(option, e.target.value)}
                                                    style={{
                                                        width: '30px',
                                                        height: '20px',
                                                        border: '1px solid #d1d5db',
                                                        borderRadius: '3px',
                                                        textAlign: 'center',
                                                        fontSize: '11px',
                                                        padding: '0 2px'
                                                    }}
                                                />
                                                
                                                <button
                                                    onClick={() => incrementQuantity(option)}
                                                    disabled={quantity >= 99}
                                                    style={{
                                                        width: '20px',
                                                        height: '20px',
                                                        border: '1px solid #d1d5db',
                                                        borderRadius: '3px',
                                                        backgroundColor: quantity >= 99 ? '#f3f4f6' : '#ffffff',
                                                        cursor: quantity >= 99 ? 'not-allowed' : 'pointer',
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'center',
                                                        fontSize: '12px',
                                                        color: quantity >= 99 ? '#9ca3af' : '#374151'
                                                    }}
                                                >
                                                    +
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                        
                        {/* Custom Options with Quantity Support */}
                        {filteredCustomOptions.map(option => {
                            const isSelected = isComponentSelected(option);
                            const quantity = getComponentQuantity(option);
                            
                            return (
                                <div
                                    key={`custom-${option}`}
                                    style={{
                                        padding: '8px 12px',
                                        backgroundColor: isSelected ? '#e6f3ff' : '#fff7ed',
                                        borderBottom: '1px solid #f0f0f0',
                                        fontSize: '12px'
                                    }}
                                >
                                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                        <div 
                                            style={{ 
                                                display: 'flex', 
                                                alignItems: 'center', 
                                                flex: 1,
                                                cursor: 'pointer'
                                            }}
                                            onClick={() => handleToggle(option)}
                                        >
                                            <input
                                                type="checkbox"
                                                checked={isSelected}
                                                onChange={() => handleToggle(option)}
                                                style={{ marginRight: '8px' }}
                                            />
                                            <span>{option} <em style={{ color: '#7c3aed' }}>(custom)</em></span>
                                        </div>
                                        
                                        {isSelected && (
                                            <div 
                                                style={{ 
                                                    display: 'flex', 
                                                    alignItems: 'center', 
                                                    gap: '4px',
                                                    marginLeft: '8px'
                                                }}
                                                onClick={(e) => e.stopPropagation()}
                                            >
                                                <button
                                                    onClick={() => decrementQuantity(option)}
                                                    disabled={quantity <= 1}
                                                    style={{
                                                        width: '20px',
                                                        height: '20px',
                                                        border: '1px solid #d1d5db',
                                                        borderRadius: '3px',
                                                        backgroundColor: quantity <= 1 ? '#f3f4f6' : '#ffffff',
                                                        cursor: quantity <= 1 ? 'not-allowed' : 'pointer',
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'center',
                                                        fontSize: '12px'
                                                    }}
                                                >
                                                    −
                                                </button>
                                                
                                                <input
                                                    type="text"
                                                    value={quantity}
                                                    onChange={(e) => handleQuantityChange(option, e.target.value)}
                                                    style={{
                                                        width: '30px',
                                                        height: '20px',
                                                        border: '1px solid #d1d5db',
                                                        borderRadius: '3px',
                                                        textAlign: 'center',
                                                        fontSize: '11px',
                                                        padding: '0 2px'
                                                    }}
                                                />
                                                
                                                <button
                                                    onClick={() => incrementQuantity(option)}
                                                    disabled={quantity >= 99}
                                                    style={{
                                                        width: '20px',
                                                        height: '20px',
                                                        border: '1px solid #d1d5db',
                                                        borderRadius: '3px',
                                                        backgroundColor: quantity >= 99 ? '#f3f4f6' : '#ffffff',
                                                        cursor: quantity >= 99 ? 'not-allowed' : 'pointer',
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'center',
                                                        fontSize: '12px'
                                                    }}
                                                >
                                                    +
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                    
                    {/* Add Custom Component Section - Keep original */}
                    <div style={{ padding: '8px', borderTop: '1px solid #e5e7eb' }}>
                        {!showCustomInput ? (
                            <button 
                                onClick={() => setShowCustomInput(true)}
                                style={{
                                    width: '100%',
                                    padding: '6px 8px',
                                    backgroundColor: '#f8fafc',
                                    border: '1px dashed #7c3aed',
                                    borderRadius: '4px',
                                    fontSize: '12px',
                                    cursor: 'pointer',
                                    color: '#7c3aed'
                                }}
                            >
                                + Add Custom Component
                            </button>
                        ) : (
                            <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
                                <input
                                    type="text"
                                    placeholder="Component name"
                                    value={newCustomValue}
                                    onChange={(e) => onNewCustomChange(e.target.value)}
                                    style={{
                                        flex: 1,
                                        padding: '4px 6px',
                                        border: '1px solid #d1d5db',
                                        borderRadius: '4px',
                                        fontSize: '12px'
                                    }}
                                    onKeyPress={(e) => {
                                        if (e.key === 'Enter') {
                                            handleAddCustom();
                                        }
                                    }}
                                />
                                <button 
                                    onClick={handleAddCustom}
                                    style={{
                                        backgroundColor: '#7c3aed',
                                        color: 'white',
                                        border: 'none',
                                        padding: '4px 8px',
                                        borderRadius: '4px',
                                        fontSize: '12px',
                                        cursor: 'pointer'
                                    }}
                                >
                                    Add
                                </button>
                                <button 
                                    onClick={() => setShowCustomInput(false)}
                                    style={{
                                        backgroundColor: '#f3f4f6',
                                        border: '1px solid #d1d5db',
                                        padding: '4px 8px',
                                        borderRadius: '4px',
                                        fontSize: '12px',
                                        cursor: 'pointer'
                                    }}
                                >
                                    Cancel
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            </DropdownPortal>
        </>
    );
};

// Asset Type Dropdown component
const AssetTypeDropdown = ({ 
    options = [], 
    selected = "", 
    onChange, 
    placeholder = "Select asset type...",
    customValue = "",
    onCustomChange,
    showCustomInput,
    setShowCustomInput
}) => {
    const [isOpen, setIsOpen] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [openUpward, setOpenUpward] = useState(false);
    const buttonRef = useRef(null);
    const menuRef = useRef(null);
    
    const filteredOptions = options.filter(option => 
        option.toLowerCase().includes(searchTerm.toLowerCase())
    );
    
    const checkDropdownPosition = () => {
        if (!buttonRef.current) return;
        
        const buttonRect = buttonRef.current.getBoundingClientRect();
        const viewportHeight = window.innerHeight;
        const dropdownHeight = 200;
        
        const spaceBelow = viewportHeight - buttonRect.bottom;
        const spaceAbove = buttonRect.top;
        
        setOpenUpward(spaceBelow < dropdownHeight && spaceAbove > dropdownHeight);
    };
    
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (
                buttonRef.current && !buttonRef.current.contains(event.target) &&
                menuRef.current && !menuRef.current.contains(event.target)
            ) {
                setIsOpen(false);
                setSearchTerm('');
            }
        };
        
        if (isOpen) {
            document.addEventListener('mousedown', handleClickOutside);
            checkDropdownPosition();
        }
        
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, [isOpen]);
    
    const handleSelect = (option) => {
        onChange(option);
        setIsOpen(false);
        setSearchTerm('');
        
        if (option === 'Other') {
            setShowCustomInput(true);
        } else {
            setShowCustomInput(false);
        }
    };
    
    const displayValue = selected === 'Other' ? (customValue || 'Other (Custom)') : selected;
    
    return (
        <>
            <Box
                ref={buttonRef}
                onClick={() => setIsOpen(!isOpen)}
                padding={2}
                border="1px solid #d1d5db"
                borderRadius="6px"
                backgroundColor="white"
                cursor="pointer"
                minHeight="36px"
                display="flex"
                alignItems="center"
                justifyContent="space-between"
                width="100%"
            >
                <Text fontSize="small" textColor={selected ? "black" : "gray"}>
                    {displayValue || placeholder}
                </Text>
                <Text fontSize="small">▼</Text>
            </Box>
            
            <DropdownPortal isOpen={isOpen} buttonRef={buttonRef} openUpward={openUpward}>
                <div
                    ref={menuRef}
                    style={{
                        backgroundColor: 'white',
                        border: '1px solid #d1d5db',
                        borderRadius: '6px',
                        boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
                        maxHeight: '200px',
                        display: 'flex',
                        flexDirection: 'column'
                    }}
                >
                    <div style={{ padding: '8px' }}>
                        <input
                            type="text"
                            placeholder="Search asset types..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            style={{
                                width: '100%',
                                padding: '4px 8px',
                                border: '1px solid #d1d5db',
                                borderRadius: '4px',
                                fontSize: '12px'
                            }}
                        />
                    </div>
                    
                    <div style={{ flex: 1, overflowY: 'auto' }}>
                        {filteredOptions.map(option => (
                            <div
                                key={option}
                                onClick={() => handleSelect(option)}
                                style={{
                                    padding: '8px 12px',
                                    cursor: 'pointer',
                                    backgroundColor: selected === option ? '#e6f3ff' : 'white',
                                    borderBottom: '1px solid #f5f5f5',
                                    fontSize: '12px'
                                }}
                                onMouseEnter={(e) => e.target.style.backgroundColor = '#f0f0f0'}
                                onMouseLeave={(e) => e.target.style.backgroundColor = selected === option ? '#e6f3ff' : 'white'}
                            >
                                {option}
                            </div>
                        ))}
                        
                        <div
                            onClick={() => handleSelect('Other')}
                            style={{
                                padding: '8px 12px',
                                cursor: 'pointer',
                                backgroundColor: selected === 'Other' ? '#e6f3ff' : 'white',
                                borderTop: '1px solid #ddd',
                                fontSize: '12px'
                            }}
                            onMouseEnter={(e) => e.target.style.backgroundColor = '#f0f0f0'}
                            onMouseLeave={(e) => e.target.style.backgroundColor = selected === 'Other' ? '#e6f3ff' : 'white'}
                        >
                            Other (Custom)
                        </div>
                    </div>
                </div>
            </DropdownPortal>
            
            {showCustomInput && selected === 'Other' && (
                <Box marginTop={1}>
                    <Input
                        value={customValue}
                        onChange={e => onCustomChange(e.target.value)}
                        placeholder="Enter custom asset type"
                        width="100%"
                        fontSize="small"
                    />
                </Box>
            )}
        </>
    );
};

// Utility function to generate Asset ID from Asset Name
const generateAssetId = (assetName) => {
    if (!assetName) return '';
    return assetName
        .replace(/\s+/g, '') // Remove all spaces
        .toUpperCase(); // Convert to uppercase
};

export function BulkAssetConfigurator({ selectedSite, assetNames, namingMethod, existingConfig, onComplete, onBack, error }) {
    const base = useBase();
    
    const assetsTable = base.getTableByNameIfExists('Assets');
    const componentsTable = base.getTableByNameIfExists('Components');
    
    const [assetTypeOptions, setAssetTypeOptions] = useState([]);
    const [componentTypeOptions, setComponentTypeOptions] = useState([]);
    const [isLoadingOptions, setIsLoadingOptions] = useState(true);
    
    const [assetConfigs, setAssetConfigs] = useState(() => 
    (assetNames || []).map(name => ({
        name,
        assetId: generateAssetId(name),
        type: '',
        customType: '',
        components: [],
        customComponents: [],
        componentGroups: {},
        excludedComponents: [], // NEW LINE - Track removed components
        selected: false,
        newCustomComponent: '',
        showCustomComponent: false,
        showCustomType: false
    }))
);

    const [bulkAssetType, setBulkAssetType] = useState('');
    const [bulkCustomType, setBulkCustomType] = useState('');
    const [bulkComponents, setBulkComponents] = useState([]);
    const [bulkCustomComponents, setBulkCustomComponents] = useState([]);
    const [newBulkCustomComponent, setNewBulkCustomComponent] = useState('');
    const [selectAll, setSelectAll] = useState(false);
    const [bulkComponentGroups, setBulkComponentGroups] = useState({});
    const [showBulkComponentGroups, setShowBulkComponentGroups] = useState(false);
    const [showBulkCustomComponent, setShowBulkCustomComponent] = useState(false);
    const [showBulkCustomType, setShowBulkCustomType] = useState(false);
    const [bulkExcludedComponents, setBulkExcludedComponents] = useState([]); 

    const [bulkUnits, setBulkUnits] = useState(1);

    
    const tableContainerRef = useRef(null);

    useEffect(() => {
        const fetchOptions = async () => {
            try {
                setIsLoadingOptions(true);
                
                let assetOptions = [];
                let componentOptions = [];
                
                if (assetsTable) {
                    const assetTypeField = assetsTable.getFieldByNameIfExists('Asset Type');
                    if (assetTypeField && assetTypeField.type === 'singleSelect') {
                        assetOptions = assetTypeField.options.choices.map(choice => choice.name);
                    }
                }
                
                if (componentsTable) {
                    const componentTypeField = componentsTable.getFieldByNameIfExists('Component Type');
                    if (componentTypeField && componentTypeField.type === 'singleSelect') {
                        componentOptions = componentTypeField.options.choices.map(choice => choice.name);
                    }
                }
                
                setAssetTypeOptions(assetOptions);
                setComponentTypeOptions(componentOptions);
                
            } catch (error) {
                console.error('Error fetching field options:', error);
                setAssetTypeOptions(['Pump', 'Fan', 'Compressor', 'Motor', 'Generator']);
                setComponentTypeOptions(['Motor', 'Impeller', 'Bearing', 'Shaft', 'Coupling']);
            } finally {
                setIsLoadingOptions(false);
            }
        };
        
        fetchOptions();
    }, [assetsTable, componentsTable]);

    useEffect(() => {
        if (existingConfig && existingConfig.length > 0) {
            // Use existing configuration if available
            setAssetConfigs(existingConfig.map(config => ({
                ...config,
                components: config.components || [],
                customComponents: config.customComponents || [],
                componentGroups: config.componentGroups || {},
                selected: false, // Reset selection state
                newCustomComponent: config.newCustomComponent || '',
                showCustomComponent: config.showCustomComponent || false,
                showCustomType: config.showCustomType || (config.type === 'Other')
            })));
        } else if (assetNames && assetNames.length > 0) {
            // Create new configuration if no existing config
            setAssetConfigs((assetNames || []).map(name => ({
                name,
                assetId: generateAssetId(name),
                type: '',
                customType: '',
                components: [],
                customComponents: [],
                componentGroups: {}, // Initialize component groups
                selected: false,
                newCustomComponent: '',
                showCustomComponent: false,
                showCustomType: false
            })));
        }
    }, [assetNames, existingConfig]);

    const updateAssetConfig = (index, field, value) => {
        setAssetConfigs(prev => {
            const updated = [...prev];
            updated[index] = { ...updated[index], [field]: value };
            
            if (field === 'name') {
                updated[index].assetId = generateAssetId(value);
            }
            
            if (field === 'type' && value !== 'Other') {
                // Set base components from DEFAULT_COMPONENTS
                const defaultComponents = DEFAULT_COMPONENTS[value] || [];
                const validComponents = defaultComponents.filter(comp => 
                    componentTypeOptions.includes(comp)
                );
                
                updated[index].components = validComponents;
                updated[index].customComponents = [];
                updated[index].excludedComponents = [];
                
                // Initialize component groups with defaults for this asset type
                const componentGroupsForType = COMPONENT_GROUPS[value] || {};
                const initialGroupSelections = {};
                
                Object.entries(componentGroupsForType).forEach(([groupName, groupConfig]) => {
                    if (groupConfig.defaultSelection) {
                        initialGroupSelections[groupName] = groupConfig.defaultSelection;
                    }
                });
                
                updated[index].componentGroups = initialGroupSelections;
                
            } else if (field === 'type' && value === 'Other') {
                updated[index].components = [];
                updated[index].customComponents = [];
                updated[index].componentGroups = {};
                updated[index].excludedComponents = [];
            }
            
            return updated;
        });
    };

    const updateAssetUnits = (index, units) => {
        const numUnits = parseInt(units) || 1;
        if (numUnits < 1 || numUnits > 20) return; // Limit to reasonable range
        
        setAssetConfigs(prev => {
            const updated = [...prev];
            updated[index].units = numUnits;
            return updated;
        });
    };

    // Handle component group changes for individual assets
    const updateAssetComponentGroups = (index, groupSelections) => {
        setAssetConfigs(prev => {
            const updated = [...prev];
            updated[index] = { ...updated[index], componentGroups: groupSelections };
            return updated;
        });
    };

    const addCustomComponentToAsset = (assetIndex, component) => {
        if (component.trim()) {
            setAssetConfigs(prev => {
                const updated = [...prev];
                if (!updated[assetIndex].customComponents.includes(component.trim())) {
                    updated[assetIndex].customComponents = [...updated[assetIndex].customComponents, component.trim()];
                }
                updated[assetIndex].newCustomComponent = '';
                return updated;
            });
        }
    };

    const addNewAsset = () => {
        setAssetConfigs(prev => {
            const newAsset = {
                name: '',
                assetId: '',
                type: '',
                customType: '',
                components: [],
                customComponents: [],
                componentGroups: {},
                units: 1, // NEW: Default to 1 unit
                selected: false,
                newCustomComponent: '',
                showCustomComponent: false,
                showCustomType: false
            };
            
            const updated = [...prev, newAsset];
            
            setTimeout(() => {
                if (tableContainerRef.current) {
                    tableContainerRef.current.scrollTo({
                        top: tableContainerRef.current.scrollHeight,
                        behavior: 'smooth'
                    });
                }
            }, 150);
            
            return updated;
        });
    };

    const removeAsset = (index) => {
        if (assetConfigs.length > 1) {
            setAssetConfigs(prev => prev.filter((_, i) => i !== index));
        }
    };

    const toggleAssetSelection = (index) => {
        setAssetConfigs(prev => {
            const updated = [...prev];
            updated[index].selected = !updated[index].selected;
            return updated;
        });
    };

    const toggleSelectAll = () => {
        const newSelectAll = !selectAll;
        setSelectAll(newSelectAll);
        setAssetConfigs(prev => 
            prev.map(asset => ({ ...asset, selected: newSelectAll }))
        );
    };

    const applyBulkAssetType = () => {
        if (!bulkAssetType) return;
        
        setAssetConfigs(prev => 
            prev.map(asset => {
                if (asset.selected) {
                    const updatedAsset = { 
                        ...asset, 
                        type: bulkAssetType,
                        customType: bulkAssetType === 'Other' ? bulkCustomType : '',
                        showCustomType: bulkAssetType === 'Other'
                    };
                    
                    if (bulkAssetType !== 'Other') {
                        // Set base components
                        const defaultComponents = DEFAULT_COMPONENTS[bulkAssetType] || [];
                        const validComponents = defaultComponents.filter(comp => 
                            componentTypeOptions.includes(comp)
                        );
                        
                        updatedAsset.components = validComponents;
                        updatedAsset.customComponents = [];
                        
                        // Initialize component groups with current bulk selections OR defaults
                        const componentGroupsForType = COMPONENT_GROUPS[bulkAssetType] || {};
                        
                        // Use bulkComponentGroups if they exist, otherwise use defaults
                        if (Object.keys(bulkComponentGroups).length > 0) {
                            updatedAsset.componentGroups = { ...bulkComponentGroups };
                        } else {
                            const initialGroupSelections = {};
                            Object.entries(componentGroupsForType).forEach(([groupName, groupConfig]) => {
                                if (groupConfig.defaultSelection) {
                                    initialGroupSelections[groupName] = groupConfig.defaultSelection;
                                }
                            });
                            updatedAsset.componentGroups = initialGroupSelections;
                        }
                        
                        updatedAsset.excludedComponents = [];

                    } else {
                        updatedAsset.components = [];
                        updatedAsset.customComponents = [];
                        updatedAsset.componentGroups = {};
                        updatedAsset.excludedComponents = [];
                    }
                    
                    return updatedAsset;
                }
                return asset;
            })
        );
        setBulkExcludedComponents([]);
    };

    const applyBulkUnits = () => {
        if (!bulkUnits) return;
        
        setAssetConfigs(prev => 
            prev.map(asset => 
                asset.selected ? { ...asset, units: parseInt(bulkUnits) || 1 } : asset
            )
        );
    };



    // Apply bulk component groups
    const applyBulkComponents = () => {
        if (bulkComponents.length === 0 && bulkCustomComponents.length === 0) return;
        
        setAssetConfigs(prev => 
            prev.map(asset => 
                asset.selected 
                    ? { 
                        ...asset, 
                        components: [...bulkComponents],
                        customComponents: [...bulkCustomComponents],
                        excludedComponents: [...bulkExcludedComponents],
                        componentGroups: { ...bulkComponentGroups } // ADD THIS LINE
                    }
                    : asset
            )
        );
    };

    const addBulkCustomComponent = (component) => {
        if (component.trim() && !bulkCustomComponents.includes(component.trim())) {
            setBulkCustomComponents(prev => [...prev, component.trim()]);
            setNewBulkCustomComponent('');
        }
    };

    const handleNext = () => {
        console.log('🔍 DEBUG: Starting handleNext');
        console.log('🔍 DEBUG: assetConfigs:', JSON.stringify(assetConfigs.map(a => ({
            name: a.name,
            type: a.type,
            components: a.components,
            componentGroups: a.componentGroups
        })), null, 2));
        
        const incomplete = assetConfigs.filter(asset => {
            const finalType = asset.type === 'Other' ? asset.customType : asset.type;
            const components = asset.components || [];
            const customComponents = asset.customComponents || [];
            const componentGroups = asset.componentGroups || {};
            const baseComponents = components.length + customComponents.length;
            
            // Validate component groups
            const groupValidation = validateComponentGroups(finalType, componentGroups);
            
            return !asset.name?.trim() || 
                !asset.assetId?.trim() || 
                !finalType || 
                baseComponents === 0 || 
                !groupValidation.isValid;
        });

        if (incomplete.length > 0) {
            alert(`Please configure name, asset ID, type, components, and required component groups for all assets. ${incomplete.length} assets are incomplete.`);
            return;
        }

        const assetIds = assetConfigs.map(asset => (asset.assetId || '').trim().toUpperCase()).filter(id => id);
        const duplicateIds = assetIds.filter((id, index) => assetIds.indexOf(id) !== index);
        
        if (duplicateIds.length > 0) {
            alert(`Duplicate Asset IDs found: ${[...new Set(duplicateIds)].join(', ')}. Please ensure all Asset IDs are unique.`);
            return;
        }

        const finalConfigs = assetConfigs.map(asset => {
            const finalType = asset.type === 'Other' ? asset.customType : asset.type;
            
            console.log(`🔍 DEBUG: Processing asset "${asset.name}"`);
            console.log('🔍 DEBUG: asset.componentGroups:', asset.componentGroups);
            
            // Get complete base list from defaults AND component groups  
            const baseComponentList = getCompleteComponentList(finalType, asset.componentGroups);
            console.log('🔍 DEBUG: baseComponentList from getCompleteComponentList:', baseComponentList);
            
            // Filter out excluded components from base list
            const filteredBaseList = baseComponentList.filter(
                comp => !asset.excludedComponents || !asset.excludedComponents.includes(comp)
            );
            
            // Combine filtered base list with manually selected components (avoid duplicates)
            const manualComponents = (asset.components || []).filter(c => !filteredBaseList.includes(c));
            const completeComponents = [...filteredBaseList, ...manualComponents, ...(asset.customComponents || [])];
            
            console.log('🔍 DEBUG: Final completeComponents:', completeComponents);
            
            // Convert to quantity format
            const componentQuantities = componentsToQuantityFormat(completeComponents);
            
            return {
                name: (asset.name || '').trim(),
                assetId: (asset.assetId || '').trim().toUpperCase(),
                type: finalType,
                units: asset.units || 1,
                componentGroups: asset.componentGroups || {},
                components: completeComponents,
                componentQuantities: componentQuantities,
                excludedComponents: asset.excludedComponents || []
            };
        });

        console.log('🔍 DEBUG: finalConfigs before onComplete:', JSON.stringify(finalConfigs.map(a => ({
            name: a.name,
            type: a.type,
            components: a.components,
            componentGroups: a.componentGroups
        })), null, 2));

        onComplete(finalConfigs);
    };

    if (isLoadingOptions) {
        return (
            <Box display="flex" alignItems="center" justifyContent="center" height="200px">
                <Text>Loading field options...</Text>
            </Box>
        );
    }

    const selectedCount = assetConfigs.filter(asset => asset.selected).length;

    return (
        <Box>
            <Heading size="large">📋 Configure Assets</Heading>
            <Text>
                <strong>📍 Site:</strong> {getSiteDisplayName(selectedSite)} | 
                <strong> 📦 Assets:</strong> {assetConfigs.length} | 
                <strong> 🏷️ Naming:</strong> {namingMethod === 'unique' ? 'Unique Names' : 'Auto-Generated'}
            </Text>
            
            <Box backgroundColor="lightBlue1" padding={2} marginTop={2} borderRadius="4px">
                {assetTypeOptions.length === 0 && (
                    <Text fontSize="small" textColor="orange">
                        ⚠️ No asset types found in Assets table. Please add options to the Asset Type field.
                    </Text>
                )}
                {componentTypeOptions.length === 0 && (
                    <Text fontSize="small" textColor="orange">
                        ⚠️ No component types found in Components table. Please add options to the Component Type field.
                    </Text>
                )}
            </Box>

            <Box backgroundColor="lightGray1" padding={3} marginBottom={3} borderRadius="8px">
                <Box display="flex" alignItems="flex-start" gap={6}>
                    <Box>
                        <Heading size="small">Bulk Operations</Heading>
                        <Text fontSize="small">Select assets below, then apply bulk settings</Text>
                        
                        <Box display="flex" alignItems="center" marginTop={2}>
                            <Button 
                                onClick={toggleSelectAll}
                                variant={selectAll ? "primary" : "default"}
                                backgroundColor={selectAll ? "#7c3aed" : undefined}
                                marginRight={2}
                                size="small"
                            >
                                {selectAll ? "Deselect All" : "Select All"}
                            </Button>
                            <Text fontSize="small">
                                {selectedCount} of {assetConfigs.length} assets selected
                            </Text>
                        </Box>
                    </Box>

                    {selectedCount > 0 && (
                        <Box display="flex" flexDirection="column" gap={4} marginLeft={"40px"}>
                            <Box display="flex" alignItems="top" gap={3} marginBottom={"20px"}>
                            <Text fontSize="small" width="100px" flexShrink={0} marginTop={"5px"}><strong>Asset Type:</strong></Text>
                            <Box display="flex" alignItems="top" gap={3} flex="1">
                                <Box width="500px" marginLeft={2}> {/* Add marginLeft */}
                                    <AssetTypeDropdown
                                        options={assetTypeOptions}
                                        selected={bulkAssetType}
                                        onChange={(type) => {
                                        setBulkAssetType(type);
                                        setBulkExcludedComponents([]); // Reset exclusions when type changes
                                        
                                        // Reset bulk component groups when type changes
                                        const componentGroupsForType = COMPONENT_GROUPS[type] || {};
                                        const initialGroupSelections = {};
                                        Object.entries(componentGroupsForType).forEach(([groupName, groupConfig]) => {
                                            if (groupConfig.defaultSelection) {
                                                initialGroupSelections[groupName] = groupConfig.defaultSelection;
                                            }
                                        });
                                        setBulkComponentGroups(initialGroupSelections);
                                        
                                        // Reset bulk components when type changes
                                        if (type !== 'Other') {
                                            const defaultComponents = DEFAULT_COMPONENTS[type] || [];
                                            const validComponents = defaultComponents.filter(comp => 
                                                componentTypeOptions.includes(comp)
                                            );
                                            setBulkComponents(validComponents);
                                        } else {
                                            setBulkComponents([]);
                                        }
                                    }} 
                                        placeholder="Select type"
                                        customValue={bulkCustomType}
                                        onCustomChange={setBulkCustomType}
                                        showCustomInput={showBulkCustomType}
                                        setShowCustomInput={setShowBulkCustomType}
                                    />
                                </Box>

                                
                                {/* Component Groups inline when needed */}
                                {bulkAssetType && COMPONENT_GROUPS[bulkAssetType] && (
                                    <Box width="150px" marginLeft={2}> {/* Add marginLeft */}
                                        <ComponentGroupSelector
                                            assetType={bulkAssetType}
                                            groupSelections={bulkComponentGroups}
                                            onGroupSelectionChange={setBulkComponentGroups}
                                            showValidation={false}
                                            compact={true}
                                        />
                                    </Box>
                                )}
                                
                                <Button 
                                    onClick={applyBulkAssetType}
                                    disabled={!bulkAssetType || (bulkAssetType === 'Other' && !bulkCustomType)}
                                    size="small"
                                    backgroundColor="#7c3aed"
                                    textColor="white"
                                    alignSelf="flex-start"
                                    marginTop={"5px"}
                                    marginLeft={2} // Add marginLeft
                                >
                                    Apply
                                </Button>
                            </Box>
                        </Box>
                        <Box display="flex" alignItems="top" gap={3} marginBottom={"20px"}>
    <Text fontSize="small" width="100px" flexShrink={0} marginTop={"5px"}>
        <strong>Units:</strong>
    </Text>
    <Box display="flex" alignItems="center" flex="1" marginLeft={2}>
        <Box display="flex" alignItems="center" gap={1} marginRight={2}>
            <button
                onClick={() => setBulkUnits(Math.max(1, bulkUnits - 1))}
                disabled={bulkUnits <= 1}
                style={{
                    marginRight: '5px',
                    width: '28px',
                    height: '28px',
                    padding: 0,
                    border: '1px solid #d1d5db',
                    borderRadius: '4px',
                    backgroundColor: bulkUnits <= 1 ? '#f3f4f6' : 'white',
                    cursor: bulkUnits <= 1 ? 'not-allowed' : 'pointer',
                    fontSize: '16px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: bulkUnits <= 1 ? '#9ca3af' : '#374151'
                }}
            >
                −
            </button>
            <input
                type="text"
                value={bulkUnits}
                onChange={e => {
                    const value = parseInt(e.target.value) || 1;
                    setBulkUnits(Math.max(1, Math.min(20, value)));
                }}
                min="1"
                max="20"
                style={{
                    width: '60px',
                    padding: '6px',
                    border: '1px solid #d1d5db',
                    borderRadius: '4px',
                    fontSize: '14px',
                    textAlign: 'center',
                    backgroundColor: 'white'
                }}
            />
            <button
                onClick={() => setBulkUnits(Math.min(20, bulkUnits + 1))}
                disabled={bulkUnits >= 20}
                style={{
                    marginLeft: "5px",
                    width: '28px',
                    height: '28px',
                    padding: 0,
                    border: '1px solid #d1d5db',
                    borderRadius: '4px',
                    backgroundColor: bulkUnits >= 20 ? '#f3f4f6' : 'white',
                    cursor: bulkUnits >= 20 ? 'not-allowed' : 'pointer',
                    fontSize: '16px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: bulkUnits >= 20 ? '#9ca3af' : '#374151'
                }}
            >
                +
            </button>
        </Box>
        <Button 
            onClick={applyBulkUnits}
            disabled={selectedCount === 0}
            size="small"
            backgroundColor="#7c3aed"
            textColor="white"
        >
            Apply
        </Button>
    </Box>
</Box>

                            <Box display="flex" alignItems="top" gap={3} marginBottom={"20px"}>
                            <Text fontSize="small" width="100px" flexShrink={0} marginTop={"5px"}><strong>Components:</strong></Text>
                            <Box display="flex" alignItems="top" gap={3} flex="1">
                                <Box width="500px" marginLeft={2}>
                                    <MultiSelectDropdown
                                        options={componentTypeOptions}
                                        selected={bulkComponents}
                                        onChange={(components) => {
                                            // Track which components were removed
                                            const previousComponents = bulkComponents || [];
                                            const removedComponents = previousComponents.filter(c => !components.includes(c));
                                            
                                            // Get the complete base list (defaults + groups) for bulk type
                                            const baseList = bulkAssetType && bulkAssetType !== 'Other' 
                                                ? getCompleteComponentList(
                                                    bulkAssetType === 'Other' ? bulkCustomType : bulkAssetType,
                                                    bulkComponentGroups
                                                )
                                                : [];
                                            
                                            // Add removed base components to exclusion list
                                            const newExclusions = removedComponents.filter(c => baseList.includes(c));
                                            const updatedExclusions = [...new Set([...bulkExcludedComponents, ...newExclusions])];
                                            
                                            // Remove from exclusions if component was re-added
                                            const finalExclusions = updatedExclusions.filter(c => !components.includes(c));
                                            
                                            // Update both components and exclusions
                                            setBulkComponents(components);
                                            setBulkExcludedComponents(finalExclusions);
                                        }}
                                        placeholder="Select components"
                                        customOptions={bulkCustomComponents}
                                        onAddCustom={addBulkCustomComponent}
                                        newCustomValue={newBulkCustomComponent}
                                        onNewCustomChange={setNewBulkCustomComponent}
                                        showCustomInput={showBulkCustomComponent}
                                        setShowCustomInput={setShowBulkCustomComponent}
                                    />
                                    {bulkAssetType && bulkAssetType !== 'Other' && (
                                        <Box marginTop={2} backgroundColor="lightGray1" padding={2} borderRadius="4px">
                                            <Text fontSize="small" textColor="gray">
                                                <strong>Complete component list for bulk:</strong> {
                                                    (() => {
                                                        const baseList = getCompleteComponentList(
                                                            bulkAssetType === 'Other' ? bulkCustomType : bulkAssetType,
                                                            bulkComponentGroups
                                                        );
                                                        // Filter out excluded components
                                                        const filteredBase = baseList.filter(
                                                            c => !bulkExcludedComponents.includes(c)
                                                        );
                                                        // Add manual components that aren't in base
                                                        const additional = bulkComponents.filter(c => !filteredBase.includes(c));
                                                        // Combine all
                                                        return [...filteredBase, ...additional, ...bulkCustomComponents].join(', ');
                                                    })()
                                                }
                                                </Text>
                                        </Box>
                                    )}
                                </Box>
                                <Button 
                                    onClick={applyBulkComponents}
                                    disabled={bulkComponents.length === 0 && bulkCustomComponents.length === 0}
                                    size="small"
                                    backgroundColor="#7c3aed"
                                    textColor="white"
                                    alignSelf="flex-start"
                                    marginTop={"5px"}
                                    marginLeft={2} // Add marginLeft
                                >
                                    Apply
                                </Button>
                            </Box>
                        </Box>
                    </Box>
                    )}
                </Box>
            </Box>

            <Box backgroundColor="white" border="1px solid #ddd" borderRadius="8px" width="100%" overflow="auto" flex="1" display="flex" flexDirection="column">
                <Box 
                    display="flex" 
                    backgroundColor="gray1" 
                    padding={3}
                    borderBottom="1px solid #ddd"
                    fontWeight="bold"
                    fontSize="small"
                    minWidth="1550px" // Updated from 1300px to accommodate new column
                >
                    <Box width="60px" flexShrink={0}>Select</Box>
                    <Box width="200px" flexShrink={0} paddingX={2}>Asset Name</Box>
                    <Box width="200px" flexShrink={0} paddingX={2}>Asset ID</Box>
                    <Box width="180px" flexShrink={0} paddingX={2}>Asset Type</Box>
                    <Box width="100px" flexShrink={0} paddingX={2}>Units</Box>
                    <Box flex="1" minWidth="350px" paddingX={2}>Components</Box>
                    <Box width="250px" flexShrink={0} paddingX={2}>Component Config</Box> {/* NEW COLUMN */}
                    <Box width="80px" flexShrink={0} textAlign="center">Actions</Box>
                </Box>

                <Box flex="1" overflow="auto" ref={tableContainerRef}>
                    {assetConfigs.map((asset, index) => (
                        <Box 
                            key={index}
                            display="flex" 
                            padding={3}
                            borderBottom={index < assetConfigs.length - 1 ? "1px solid #eee" : "none"}
                            backgroundColor={asset.selected ? '#e6f3ff' : 'white'} // Original design color
                            minWidth="1550px" // Updated to match header
                            fontSize="small"
                        >
                            {/* Select checkbox */}
                            <Box width="60px" flexShrink={0} display="flex" alignItems="center">
                                <input
                                    type="checkbox"
                                    checked={asset.selected}
                                    onChange={() => toggleAssetSelection(index)}
                                    style={{ cursor: 'pointer' }}
                                />
                            </Box>

                            {/* Asset Name */}
                            <Box width="200px" flexShrink={0} paddingX={2} paddingTop="8px">
                               <input
                                    type="text"
                                    value={asset.name}
                                    onChange={e => updateAssetConfig(index, 'name', e.target.value)}
                                    placeholder="Enter asset name"
                                    style={{
                                        width: '100%',
                                        padding: '8px 12px',
                                        border: '1px solid #d1d5db',
                                        borderRadius: '6px',
                                        fontSize: '14px',
                                        backgroundColor: 'white',
                                        outline: 'none',
                                        minHeight: '36px',
                                        boxSizing: 'border-box'
                                    }}
                                />
                            </Box>

                            {/* Asset ID */}
                            <Box width="200px" flexShrink={0} paddingX={2} paddingTop="8px">
                                <input
                                    type="text"
                                    value={asset.assetId}
                                    onChange={e => updateAssetConfig(index, 'assetId', e.target.value)}
                                    placeholder="Auto-generated"
                                    style={{
                                        width: '100%',
                                        padding: '8px 12px',
                                        border: '1px solid #d1d5db',
                                        borderRadius: '6px',
                                        fontSize: '14px',
                                        backgroundColor: 'white',
                                        outline: 'none',
                                        minHeight: '36px',
                                        boxSizing: 'border-box'
                                    }}
                                />
                            </Box>

                            {/* Asset Type */}
                            <Box width="180px" flexShrink={0} paddingX={2} paddingTop="8px">
                                <AssetTypeDropdown
                                    options={assetTypeOptions}
                                    selected={asset.type}
                                    onChange={(value) => updateAssetConfig(index, 'type', value)}
                                    placeholder="Select type"
                                    customValue={asset.customType}
                                    onCustomChange={(value) => updateAssetConfig(index, 'customType', value)}
                                    showCustomInput={asset.showCustomType}
                                    setShowCustomInput={(show) => updateAssetConfig(index, 'showCustomType', show)}
                                />
                            </Box>

                            {/* NEW: Units Column */}
                            <Box width="100px" flexShrink={0} paddingX={2} paddingTop="8px">
                                <Box display="flex" alignItems="center" gap={1}>
                                    <button
                                        onClick={() => updateAssetUnits(index, Math.max(1, (asset.units || 1) - 1))}
                                        disabled={(asset.units || 1) <= 1}
                                        style={{
                                            marginRight:'2px',
                                            width: '24px',
                                            minHeight: '36px',
                                            padding: 0,
                                            border: '1px solid #d1d5db',
                                            borderRadius: '4px',
                                            backgroundColor: (asset.units || 1) <= 1 ? '#f3f4f6' : 'white',
                                            cursor: (asset.units || 1) <= 1 ? 'not-allowed' : 'pointer',
                                            fontSize: '14px',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            color: (asset.units || 1) <= 1 ? '#9ca3af' : '#374151'
                                        }}
                                    >
                                        −
                                    </button>
                                    <input
                                        type="text"
                                        value={asset.units || 1}
                                        onChange={e => {
                                            const value = parseInt(e.target.value) || 1;
                                            updateAssetUnits(index, Math.max(1, Math.min(20, value)));
                                        }}
                                        min="1"
                                        max="20"
                                        style={{
                                            width: '45px',
                                            minHeight: '36px',
                                            padding: '4px',
                                            border: '1px solid #d1d5db',
                                            borderRadius: '4px',
                                            fontSize: '14px',
                                            textAlign: 'center',
                                            backgroundColor: 'white'
                                        }}
                                    />
                                    <button
                                        onClick={() => updateAssetUnits(index, Math.min(20, (asset.units || 1) + 1))}
                                        disabled={(asset.units || 1) >= 20}
                                        style={{
                                            marginLeft:'2px',
                                            width: '24px',
                                            minHeight: '36px',
                                            padding: 0,
                                            border: '1px solid #d1d5db',
                                            borderRadius: '4px',
                                            backgroundColor: (asset.units || 1) >= 20 ? '#f3f4f6' : 'white',
                                            cursor: (asset.units || 1) >= 20 ? 'not-allowed' : 'pointer',
                                            fontSize: '14px',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            color: (asset.units || 1) >= 20 ? '#9ca3af' : '#374151'
                                        }}
                                    >
                                        +
                                    </button>
                                </Box>
                            </Box>


                            {/* Components */}
                            <Box flex="1" minWidth="350px" paddingX={2} paddingTop="8px">
                                <MultiSelectDropdown
                                    options={componentTypeOptions}
                                    selected={asset.components}
                                    onChange= {(components) => {
                                        // Track which components were removed
                                        const previousComponents = asset.components || [];
                                        const removedComponents = previousComponents.filter(c => !components.includes(c));
                                        
                                        // Get the complete base list (defaults + groups)
                                        const baseList = asset.type && asset.type !== 'Other' 
                                            ? getCompleteComponentList(
                                                asset.type === 'Other' ? asset.customType : asset.type,
                                                asset.componentGroups
                                            )
                                            : [];
                                        
                                        // Add removed base components to exclusion list
                                        const newExclusions = removedComponents.filter(c => baseList.includes(c));
                                        const updatedExclusions = [...new Set([...(asset.excludedComponents || []), ...newExclusions])];
                                        
                                        // Remove from exclusions if component was re-added
                                        const finalExclusions = updatedExclusions.filter(c => !components.includes(c));
                                        
                                        // Update both components and exclusions
                                        setAssetConfigs(prev => {
                                            const updated = [...prev];
                                            updated[index] = {
                                                ...updated[index],
                                                components,
                                                excludedComponents: finalExclusions
                                            };
                                            return updated;
                                        });
                                    }}
                                    placeholder="Select components"
                                    customOptions={asset.customComponents}
                                    onAddCustom={(component) => addCustomComponentToAsset(index, component)}
                                    newCustomValue={asset.newCustomComponent}
                                    onNewCustomChange={(value) => updateAssetConfig(index, 'newCustomComponent', value)}
                                    showCustomInput={asset.showCustomComponent}
                                    setShowCustomInput={(show) => updateAssetConfig(index, 'showCustomComponent', show)}
                                />
                                
                                
                                {/* Display complete component list */}
                                {asset.type && asset.type !== 'Other' && (
                                    <Box marginTop={2} backgroundColor="lightGray1" padding={2} borderRadius="4px">
                                        <Text fontSize="small" textColor="gray">
                                            <strong>Complete component list:</strong> {
                                                (() => {
                                                    const baseList = getCompleteComponentList(
                                                        asset.type === 'Other' ? asset.customType : asset.type,
                                                        asset.componentGroups
                                                    );
                                                    // Filter out excluded components
                                                    const filteredBase = baseList.filter(
                                                        c => !asset.excludedComponents || !asset.excludedComponents.includes(c)
                                                    );
                                                    // Add manual components that aren't in base
                                                    const additional = (asset.components || []).filter(c => !filteredBase.includes(c));
                                                    // Combine all
                                                    return [...filteredBase, ...additional, ...(asset.customComponents || [])].join(', ');
                                                })()
                                            }
                                        </Text>
                                    </Box>
                                )}
                            </Box>

                            {/* NEW COLUMN: Component Configuration */}
                            <Box width="250px" flexShrink={0} paddingX={2} paddingTop="8px">
                                {asset.type && COMPONENT_GROUPS[asset.type] ? (
                                    <ComponentGroupSelector
                                        assetType={asset.type}
                                        groupSelections={asset.componentGroups}
                                        onGroupSelectionChange={(groupSelections) => updateAssetComponentGroups(index, groupSelections)}
                                        showValidation={true}
                                        compact={true} // Use compact mode for table
                                    />
                                ) : asset.type ? (
                                    <Text fontSize="small" textColor="gray" textAlign="center">
                                        No configuration needed
                                    </Text>
                                ) : (
                                    <Text fontSize="small" textColor="gray" textAlign="center">
                                        Select asset type first
                                    </Text>
                                )}
                            </Box>

                            {/* Actions */}
                            <Box width="80px" flexShrink={0} display="flex" justifyContent="center" paddingTop="8px">
                                <Button
                                    onClick={() => removeAsset(index)}
                                    variant="danger"
                                    size="small"
                                    disabled={assetConfigs.length <= 1}
                                    aria-label="Remove asset"
                                >
                                    🗑️
                                </Button>
                            </Box>
                        </Box>
                    ))}
                </Box>
            </Box>

            {/* Footer with Add Asset and Navigation */}
            <Box display="flex" justifyContent="space-between" alignItems="center" marginTop={3} marginBottom={4}>
                <Button onClick={addNewAsset} variant="primary">
                    ➕ Add Another Asset
                </Button>
                
                <Box display="flex" gap={2}>
                    <Button onClick={onBack}>
                        ← Back
                    </Button>
                    <Button 
                        onClick={handleNext}
                        backgroundColor="#7c3aed"
                        textColor="white"
                        disabled={assetConfigs.length === 0}
                        marginLeft={"10px"}
                    >
                        Continue to Summary →
                    </Button>
                </Box>
            </Box>

            {error && (
                <Box padding={2} backgroundColor="lightRed" borderRadius="4px" marginTop={2}>
                    <Text textColor="red">{error}</Text>
                </Box>
            )}
        </Box>
    );
};