import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Box, FormField, Text } from '@airtable/blocks/ui';
import { COMPONENT_GROUPS } from '../utils/constants.js';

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

// Simple Gearbox Dropdown component (no search needed)
const GearboxDropdown = ({ 
    options = [], 
    selected = "", 
    onChange,
    hasError = false
}) => {
    const [isOpen, setIsOpen] = useState(false);
    const buttonRef = useRef(null);
    const menuRef = useRef(null);
    
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (
                buttonRef.current && !buttonRef.current.contains(event.target) &&
                menuRef.current && !menuRef.current.contains(event.target)
            ) {
                setIsOpen(false);
            }
        };
        
        if (isOpen) {
            document.addEventListener('mousedown', handleClickOutside);
        }
        
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, [isOpen]);
    
    const handleSelect = (option) => {
        onChange(option);
        setIsOpen(false);
    };
    
    return (
        <>
            <Box
                ref={buttonRef}
                onClick={() => setIsOpen(!isOpen)}
                padding={2}
                border={hasError ? "2px solid #ef4444" : "1px solid #d1d5db"}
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
                    {selected || "Select gearbox"}
                </Text>
                <Text fontSize="small">▼</Text>
            </Box>
            
            <DropdownPortal isOpen={isOpen} buttonRef={buttonRef}>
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
                    <div style={{ flex: 1, overflowY: 'auto' }}>
                        {options.map(option => (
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
                    </div>
                </div>
            </DropdownPortal>
        </>
    );
};

export const ComponentGroupSelector = ({ 
    assetType, 
    groupSelections = {}, 
    onGroupSelectionChange,
    showValidation = false,
    compact = false // New prop for table display
}) => {
    const componentGroups = COMPONENT_GROUPS[assetType] || {};
    
    // Don't render if no component groups for this asset type
    if (Object.keys(componentGroups).length === 0) {
        return null;
    }
    
    const handleSelectionChange = (groupName, selectedOption) => {
        const updatedSelections = { ...groupSelections };
        
        if (selectedOption) {
            updatedSelections[groupName] = selectedOption;
        } else {
            delete updatedSelections[groupName];
        }
        
        onGroupSelectionChange(updatedSelections);
    };

    // Helper function to determine if stages configuration should be shown
    const shouldShowStagesConfig = (groupName, selectedOption) => {
        return !compact && groupName === 'Gearbox' && selectedOption && selectedOption !== 'Gearbox - Single Stage';
    };

    // Compact version for table display
    if (compact) {
        return (
            <Box>
                {Object.entries(componentGroups).map(([groupName, groupConfig]) => {
                    const selectedValue = groupSelections[groupName] || groupConfig.defaultSelection || '';
                    const isRequired = groupConfig.required;
                    const hasError = showValidation && isRequired && !selectedValue;
                    
                    return (
                        <GearboxDropdown
                            key={groupName}
                            options={groupConfig.options}
                            selected={selectedValue}
                            onChange={(value) => handleSelectionChange(groupName, value)}
                            hasError={hasError}
                        />
                    );
                })}
            </Box>
        );
}
    
    // Full version for dedicated configuration areas
    return (
        <Box marginTop={3} backgroundColor="lightBlue1" padding={3} borderRadius="6px">
            <Text marginBottom={2}>
                <strong>🔧 Configure {assetType} Components</strong>
            </Text>
            <Text fontSize="small" textColor="gray" marginBottom={3}>
                Select specific component types for this {assetType.toLowerCase()}:
            </Text>
            
            <Box display="flex" flexDirection="row" gap={3}>
                {/* Left side: Component Type Selection */}
                <Box flex="2" minWidth="300px">
                    {Object.entries(componentGroups).map(([groupName, groupConfig]) => {
                        const selectedValue = groupSelections[groupName] || groupConfig.defaultSelection || '';
                        const isRequired = groupConfig.required;
                        const hasError = showValidation && isRequired && !selectedValue;
                        
                        return (
                            <FormField 
                                key={groupName}
                                label={
                                    <Box display="flex" alignItems="center">
                                        <Text>
                                            {groupName}
                                            {isRequired && <Text textColor="red"> *</Text>}
                                        </Text>
                                    </Box>
                                }
                                marginBottom={2}
                            >
                                <select
                                    value={selectedValue}
                                    onChange={(e) => handleSelectionChange(groupName, e.target.value)}
                                    style={{
                                        width: '100%',
                                        padding: '8px 12px',
                                        border: hasError ? '2px solid #ef4444' : '1px solid #d1d5db',
                                        borderRadius: '6px',
                                        fontSize: '14px',
                                        backgroundColor: 'white',
                                        outline: 'none',
                                        cursor: 'pointer',
                                        minHeight: '36px',
                                        boxSizing: 'border-box',
                                        appearance: 'none', // Remove default browser styling
                                        backgroundImage: 'url("data:image/svg+xml;charset=UTF-8,%3csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 24 24\' fill=\'none\' stroke=\'currentColor\' stroke-width=\'2\' stroke-linecap=\'round\' stroke-linejoin=\'round\'%3e%3cpolyline points=\'6,9 12,15 18,9\'%3e%3c/polyline%3e%3c/svg%3e")',
                                        backgroundRepeat: 'no-repeat',
                                        backgroundPosition: 'right 8px center',
                                        backgroundSize: '16px',
                                        paddingRight: '32px' // Make room for the arrow
                                    }}
                                >
                                    {groupConfig.options.map(option => (
                                        <option key={option} value={option}>
                                            {option}
                                        </option>
                                    ))}
                                </select>
                            </FormField>
                        );
                    })}
                </Box>

                {/* Right side: Stages Configuration (only when needed) */}
                {Object.entries(componentGroups).map(([groupName, groupConfig]) => {
                    const selectedValue = groupSelections[groupName] || groupConfig.defaultSelection || '';
                    
                    if (shouldShowStagesConfig(groupName, selectedValue)) {
                        return (
                            <Box key={`${groupName}-config`} flex="1" minWidth="200px">
                                <Text fontSize="small" marginBottom={2}>
                                    <strong>Stages Configuration</strong>
                                </Text>
                                <Box 
                                    backgroundColor="white" 
                                    padding={2} 
                                    borderRadius="4px" 
                                    border="1px solid #e5e7eb"
                                >
                                    <Text fontSize="small" textColor="gray">
                                        {selectedValue === 'Gearbox - Two stages' && 'Configure 2-stage parameters'}
                                        {selectedValue === 'Gearbox - Three stages' && 'Configure 3-stage parameters'}
                                        {selectedValue === 'Gearbox - Four stages' && 'Configure 4-stage parameters'}
                                    </Text>
                                    {/* Future enhancement: Add actual stage configuration inputs here */}
                                </Box>
                            </Box>
                        );
                    }
                    return null;
                })}
                
                {/* If no stages config needed, add spacer */}
                {!Object.entries(componentGroups).some(([groupName, groupConfig]) => {
                    const selectedValue = groupSelections[groupName] || groupConfig.defaultSelection || '';
                    return shouldShowStagesConfig(groupName, selectedValue);
                }) && (
                    <Box flex="1" minWidth="200px">
                        {/* Empty space for better layout */}
                    </Box>
                )}
            </Box>
        </Box>
    );
};