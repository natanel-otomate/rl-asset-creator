// Enhanced MultiSelectDropdown component with quantity support
// This should replace the existing MultiSelectDropdown in BulkAssetConfigurator.js

import React, { useState, useEffect, useRef } from 'react';
import { Box, Text } from '@airtable/blocks/ui';

// Portal component for dropdown positioning
const DropdownPortal = ({ children, isOpen, buttonRef, openUpward = false }) => {
    const [position, setPosition] = useState({ top: 0, left: 0, width: 0 });
    
    useEffect(() => {
        if (!isOpen || !buttonRef.current) return;
        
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
    }, [isOpen, buttonRef, openUpward]);
    
    if (!isOpen) return null;
    
    return (
        <div style={{
            position: 'absolute',
            top: position.top,
            left: position.left,
            width: position.width,
            zIndex: 999999,
            pointerEvents: 'auto'
        }}>
            {children}
        </div>
    );
};

// Enhanced Multi-select dropdown component with quantity support
const MultiSelectDropdown = ({ 
    options = [], 
    selected = [], // Now expects array of {component: string, quantity: number} objects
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
        const dropdownHeight = 350; // Increased for quantity controls
        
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
    
    // Helper function to get quantity for a component
    const getComponentQuantity = (componentName) => {
        const selectedItem = selected.find(item => item.component === componentName);
        return selectedItem ? selectedItem.quantity : 0;
    };
    
    // Helper function to check if component is selected
    const isComponentSelected = (componentName) => {
        return selected.some(item => item.component === componentName);
    };
    
    const handleToggle = (option) => {
        const isSelected = isComponentSelected(option);
        
        if (isSelected) {
            // Remove component
            const newSelected = selected.filter(item => item.component !== option);
            onChange(newSelected);
        } else {
            // Add component with quantity 1
            const newSelected = [...selected, { component: option, quantity: 1 }];
            onChange(newSelected);
        }
    };
    
    const handleQuantityChange = (componentName, newQuantity) => {
        const quantity = Math.max(1, Math.min(99, parseInt(newQuantity) || 1));
        const newSelected = selected.map(item => 
            item.component === componentName 
                ? { ...item, quantity } 
                : item
        );
        onChange(newSelected);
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
    
    // Calculate total selected items and components
    const totalSelectedItems = selected.reduce((sum, item) => sum + item.quantity, 0);
    const totalSelectedComponents = selected.length;
    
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
                    {selected.length === 0 ? (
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
                    
                    {/* Options List */}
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
                        
                        {/* Custom Options */}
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
                    
                    {/* Add Custom Component Section */}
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

export default MultiSelectDropdown;