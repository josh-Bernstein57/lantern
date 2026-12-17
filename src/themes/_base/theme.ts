import type { ColorSystemOptions, ThemeOptions } from '@mui/material/styles';
import type {} from '@mui/material/themeCssVarsAugmentation';

import { DARK, FOCUS_RING_WIDTH, MOTION, RADIUS, TV, TV_SELECTOR, TV_TYPE, TYPE } from '../lantern/tokens';

const LIST_ICON_WIDTH = 36;

/** The default "Dark" color scheme. */
export const DEFAULT_COLOR_SCHEME: ColorSystemOptions = {
    palette: {
        mode: 'dark',
        primary: {
            main: '#00a4dc'
        },
        secondary: {
            main: '#00a4dc'
        },
        background: {
            default: '#101010',
            paper: '#202020'
        },
        action: {
            selectedOpacity: 0.2
        },
        starIcon: {
            main: '#f2b01e' // Yellow color
        },
        brand: {
            main: DARK.brand
        },
        error: {
            main: '#c62828' // Red color
        },
        AppBar: {
            defaultBg: '#202020'
        }
    }
};

/** The default customizations to the default MUI theme. */
export const DEFAULT_THEME_OPTIONS: ThemeOptions = {
    // Lantern type scale, shape and motion (see themes/lantern/tokens.ts)
    typography: {
        fontFamily: TYPE.fontFamily,
        button: {
            textTransform: 'none',
            fontWeight: 600,
            [TV_SELECTOR]: TV_TYPE.button
        },
        // Each variant grows in TV layout (the `tv` variant of the design plan)
        h1: { ...TYPE.h1, [TV_SELECTOR]: TV_TYPE.h1 },
        h2: { ...TYPE.h2, [TV_SELECTOR]: TV_TYPE.h2 },
        h3: { ...TYPE.h3, [TV_SELECTOR]: TV_TYPE.h3 },
        h4: { ...TYPE.h4, [TV_SELECTOR]: TV_TYPE.h4 },
        body1: { ...TYPE.body1, [TV_SELECTOR]: TV_TYPE.body1 },
        body2: { ...TYPE.body2, [TV_SELECTOR]: TV_TYPE.body2 },
        caption: { ...TYPE.caption, [TV_SELECTOR]: TV_TYPE.caption }
    },
    shape: {
        borderRadius: RADIUS.md
    },
    transitions: {
        easing: {
            easeInOut: MOTION.easingStandard,
            easeOut: MOTION.easingEmphasized
        },
        duration: {
            shortest: MOTION.durationFast,
            shorter: MOTION.durationBase,
            short: MOTION.durationBase
        }
    },
    components: {
        MuiButtonBase: {
            styleOverrides: {
                root: ({ theme }) => ({
                    '&.Mui-focusVisible': {
                        outline: `${FOCUS_RING_WIDTH}px solid ${theme.vars.palette.secondary.main}`,
                        outlineOffset: FOCUS_RING_WIDTH,
                        [TV_SELECTOR]: {
                            outlineWidth: TV.focusRingWidth
                        }
                    }
                })
            }
        },
        MuiPaper: {
            styleOverrides: {
                // Lantern uses surface colors for elevation, not MUI's white overlay gradients
                root: {
                    backgroundImage: 'none'
                }
            }
        },
        MuiDialog: {
            styleOverrides: {
                paper: {
                    borderRadius: RADIUS.lg
                }
            }
        },
        MuiTooltip: {
            styleOverrides: {
                tooltip: {
                    borderRadius: RADIUS.sm
                }
            }
        },
        MuiAlert: {
            styleOverrides: {
                message: {
                    // NOTE: This seems like a bug. Block content does not fill the container width.
                    flexGrow: 1
                }
            }
        },
        MuiAppBar: {
            styleOverrides: {
                colorTransparent: ({ theme }) => ({
                    color: theme.vars.palette.text.primary
                })
            }
        },
        MuiButton: {
            defaultProps: {
                variant: 'contained'
            },
            styleOverrides: {
                root: {
                    [TV_SELECTOR]: {
                        minHeight: TV.minTarget,
                        paddingInline: 32,
                        borderRadius: RADIUS.lg
                    }
                }
            },
            variants: [
                {
                    props: {
                        size: 'large'
                    },
                    style: {
                        fontSize: '1rem',
                        fontWeight: 'bold'
                    }
                }
            ]
        },
        MuiIconButton: {
            styleOverrides: {
                root: {
                    [TV_SELECTOR]: {
                        minWidth: TV.minTarget,
                        minHeight: TV.minTarget,
                        '& .MuiSvgIcon-root': {
                            fontSize: '2rem'
                        }
                    }
                }
            }
        },
        // Form primitives are MUI inputs themed here; TV gets larger text and targets
        MuiInputBase: {
            styleOverrides: {
                root: {
                    [TV_SELECTOR]: {
                        fontSize: TV_TYPE.body1.fontSize,
                        minHeight: TV.minTarget
                    }
                }
            }
        },
        MuiInputLabel: {
            styleOverrides: {
                root: {
                    [TV_SELECTOR]: {
                        fontSize: TV_TYPE.body2.fontSize
                    }
                }
            }
        },
        MuiSwitch: {
            styleOverrides: {
                root: {
                    [TV_SELECTOR]: {
                        transform: 'scale(1.4)',
                        marginInline: 12
                    }
                }
            }
        },
        MuiMenuItem: {
            styleOverrides: {
                root: {
                    [TV_SELECTOR]: {
                        minHeight: TV.minTarget,
                        fontSize: TV_TYPE.body1.fontSize
                    }
                }
            }
        },
        MuiFormControl: {
            defaultProps: {
                variant: 'filled'
            }
        },
        MuiFormHelperText: {
            styleOverrides: {
                root: {
                    fontSize: '1rem'
                }
            }
        },
        MuiTextField: {
            defaultProps: {
                variant: 'filled'
            }
        },
        MuiListItemIcon: {
            styleOverrides: {
                root: {
                    minWidth: LIST_ICON_WIDTH
                }
            }
        },
        MuiListSubheader: {
            styleOverrides: {
                root: {
                    // NOTE: Added for drawer subheaders, but maybe it won't work in other cases?
                    backgroundColor: 'inherit',
                    position: 'initial'
                }
            }
        },
        MuiListItemText: {
            styleOverrides: {
                inset: {
                    paddingLeft: LIST_ICON_WIDTH
                }
            }
        }
    }
};
