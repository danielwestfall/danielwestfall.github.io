import React, { useState } from 'react';
import { 
    Typography, 
    Paper, 
    IconButton, 
    TextField, 
    Box, 
    Tooltip,
    Grid,
    FormControl,
    InputLabel,
    Select,
    MenuItem,
    Button
} from "@mui/material";
import ThumbUpIcon from '@mui/icons-material/ThumbUp';
import ThumbDownIcon from '@mui/icons-material/ThumbDown';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import TimerIcon from '@mui/icons-material/Timer';
import TipsAndUpdatesIcon from '@mui/icons-material/TipsAndUpdates';
import FlagIcon from '@mui/icons-material/Flag';
import SaveIcon from '@mui/icons-material/Save';
import CancelIcon from '@mui/icons-material/Cancel';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';

export default function AdTimelineCard({
    ad,
    nextAd,
    formatTime,
    estimateDuration,
    onVote,
    onUpdateAd,
    onDeleteAd,
    onRequestImprovement,
    onOpenFlag,
    voices
}) {
    const [isEditing, setIsEditing] = useState(false);
    const [editForm, setEditForm] = useState(ad);

    const duration = ad.duration || 0;
    const effectiveVideoDuration = ad.mode === 'fluid' ? duration * (ad.videoRate || 1) : duration;
    
    // Compute Overlap
    const isOverlapping = nextAd && (
        (ad.mode !== 'pause' && ad.time + effectiveVideoDuration > nextAd.time) || 
        (ad.time === nextAd.time)
    );

    const handleStartEdit = () => {
        setEditForm({ ...ad });
        setIsEditing(true);
    };

    const handleCancelEdit = () => {
        setIsEditing(false);
    };

    const handleSaveEdit = () => {
        // Recalculate duration if text or rate changed
        const newDuration = estimateDuration(editForm.text, editForm.rate);
        const updatedAd = { ...editForm, duration: newDuration };
        onUpdateAd(updatedAd);
        setIsEditing(false);
    };

    const handleFormChange = (field, value) => {
        setEditForm(prev => ({ ...prev, [field]: value }));
    };

    return (
        <Grid item xs={12}>
            <Paper
                style={{
                    padding: '12px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px',
                    borderLeft: isOverlapping ? '4px solid var(--md-sys-color-primary)' : '4px solid transparent',
                    backgroundColor: isOverlapping ? 'rgba(255, 61, 0, 0.08)' : 'var(--md-sys-color-surface)',
                }}
            >
                {/* ── ROW 1: timestamp + description text (full width) ── */}
                {isEditing ? (
                    <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                        <TextField
                            label="Time (s)"
                            type="number"
                            size="small"
                            value={editForm.time}
                            onChange={(e) => handleFormChange('time', parseFloat(e.target.value))}
                            sx={{ width: '100px' }}
                        />
                        <TextField
                            label="Description Text"
                            multiline
                            size="small"
                            value={editForm.text}
                            onChange={(e) => handleFormChange('text', e.target.value)}
                            sx={{ flex: 1, minWidth: '180px' }}
                        />
                    </Box>
                ) : (
                    <Box>
                        <Typography variant="caption" sx={{ fontWeight: 'bold', color: 'secondary.main', display: 'block', mb: 0.5 }}>
                            {formatTime(ad.time)}
                            {isOverlapping && (
                                <Tooltip title={`Warning: Overlaps with next AD (consumes ${effectiveVideoDuration.toFixed(1)}s)`}>
                                    <WarningAmberIcon sx={{ fontSize: '0.9rem', color: 'warning.main', ml: 0.5, verticalAlign: 'middle' }} />
                                </Tooltip>
                            )}
                        </Typography>
                        <Typography variant="body2" sx={{ color: 'text.primary', lineHeight: 1.5 }}>
                            {ad.text}
                        </Typography>
                    </Box>
                )}

                {/* ── ROW 2: meta chips + action buttons ── */}
                <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 0.5, borderTop: '1px solid', borderColor: 'divider', pt: 1 }}>
                    {/* Vote controls (full version only; the demo has no shared votes) */}
                    {!isEditing && onVote && (
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.25, mr: 0.5 }}>
                            <IconButton size="small" onClick={() => onVote(ad.id, 'up')} color="primary" aria-label="Upvote Description">
                                <ThumbUpIcon sx={{ fontSize: '1rem' }} />
                            </IconButton>
                            <Typography variant="caption" sx={{ fontWeight: 'bold', minWidth: '16px', textAlign: 'center' }}>{ad.votes || 0}</Typography>
                            <IconButton size="small" onClick={() => onVote(ad.id, 'down')} color="secondary" aria-label="Downvote Description">
                                <ThumbDownIcon sx={{ fontSize: '1rem' }} />
                            </IconButton>
                        </Box>
                    )}

                    {/* Duration chip */}
                    {!isEditing && (
                        <Box sx={{ display: 'flex', alignItems: 'center', color: 'text.secondary', mr: 0.5 }}>
                            <TimerIcon sx={{ fontSize: '0.85rem', mr: '2px' }} />
                            <Typography variant="caption">{duration.toFixed(1)}s</Typography>
                        </Box>
                    )}

                    {/* Mode badge */}
                    {!isEditing && (
                        <Typography variant="caption" sx={{ bgcolor: 'rgba(255,255,255,0.08)', color: 'text.secondary', px: '6px', py: '2px', borderRadius: '4px', fontWeight: 500 }}>
                            {ad.mode?.toUpperCase()}
                            {ad.mode === 'fluid' && ` · ${ad.videoRate || 1}x · ${ad.videoVolume ?? 50}%vol`}
                        </Typography>
                    )}

                    {/* Voice label */}
                    {!isEditing && ad.voice && (
                        <Typography variant="caption" sx={{ color: 'text.secondary', fontStyle: 'italic', flexGrow: 1 }}>
                            {ad.voice} ({ad.rate}x)
                        </Typography>
                    )}

                    {/* Suggest improvement */}
                    {!isEditing && onRequestImprovement && ad.votes < 0 && (
                        <Tooltip title="Downvoted — suggest an improvement?">
                            <IconButton size="small" color="warning" onClick={() => onRequestImprovement(ad)} aria-label="Suggest improvement">
                                <TipsAndUpdatesIcon sx={{ fontSize: '1rem' }} />
                            </IconButton>
                        </Tooltip>
                    )}

                    {/* Flag */}
                    {!isEditing && onOpenFlag && (
                        <Tooltip title="Flag as offensive or inappropriate">
                            <IconButton size="small" onClick={() => onOpenFlag(ad)} aria-label="Flag description as inappropriate" sx={{ color: 'text.secondary', '&:hover': { color: 'error.main' } }}>
                                <FlagIcon sx={{ fontSize: '1rem' }} />
                            </IconButton>
                        </Tooltip>
                    )}

                    {/* Action buttons align right */}
                    <Box sx={{ flexGrow: isEditing ? 1 : 0, marginLeft: 'auto', display: 'flex', gap: 0.5 }}>
                        {isEditing ? (
                            <>
                                <Button 
                                    size="small" 
                                    variant="outlined" 
                                    color="error" 
                                    onClick={handleCancelEdit}
                                    startIcon={<CancelIcon />}
                                    sx={{ py: 0 }}
                                >
                                    Cancel
                                </Button>
                                <Button 
                                    size="small" 
                                    variant="contained" 
                                    color="primary" 
                                    onClick={handleSaveEdit}
                                    startIcon={<SaveIcon />}
                                    sx={{ py: 0 }}
                                >
                                    Save
                                </Button>
                            </>
                        ) : (
                            <>
                                <IconButton 
                                    size="small" 
                                    onClick={handleStartEdit} 
                                    color="primary"
                                    aria-label="Edit Description"
                                    sx={{ padding: '4px' }}
                                >
                                    <EditIcon sx={{ fontSize: '1.2rem' }} />
                                </IconButton>
                                <IconButton 
                                    size="small" 
                                    onClick={() => onDeleteAd(ad.id)} 
                                    color="error"
                                    aria-label="Delete Description"
                                    sx={{ padding: '4px' }}
                                >
                                    <DeleteIcon sx={{ fontSize: '1.2rem' }} />
                                </IconButton>
                            </>
                        )}
                    </Box>
                </Box>

                {/* ── ROW 3: edit-mode voice/rate/mode controls ── */}
                {isEditing && (
                    <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap', alignItems: 'center', pt: 1, borderTop: '1px solid', borderColor: 'divider' }}>
                        <FormControl size="small" sx={{ minWidth: '150px', flex: 1 }}>
                            <InputLabel>Voice</InputLabel>
                            <Select value={editForm.voice || ''} label="Voice" onChange={(e) => handleFormChange('voice', e.target.value)}>
                                {voices && voices.map((v, i) => (
                                    <MenuItem key={i} value={v.name}>{v.name}</MenuItem>
                                ))}
                            </Select>
                        </FormControl>
                        <Box sx={{ display: 'flex', flexDirection: 'column', minWidth: '100px', flex: 1 }}>
                            <Typography variant="caption">Rate: {editForm.rate}x</Typography>
                            <input type="range" min={0.5} max={4} step={0.1} value={editForm.rate || 1} onChange={(e) => handleFormChange('rate', parseFloat(e.target.value))} style={{ width: '100%' }} aria-label={`Speech rate: ${editForm.rate}x`} />
                        </Box>
                        <FormControl size="small" sx={{ minWidth: '100px' }}>
                            <InputLabel>Mode</InputLabel>
                            <Select value={editForm.mode || 'pause'} label="Mode" onChange={(e) => handleFormChange('mode', e.target.value)}>
                                <MenuItem value="pause">Pause</MenuItem>
                                <MenuItem value="duck">Duck</MenuItem>
                                <MenuItem value="fluid">Fluid</MenuItem>
                            </Select>
                        </FormControl>
                        {editForm.mode === 'fluid' && (
                            <>
                                <Box sx={{ display: 'flex', flexDirection: 'column', minWidth: '100px', flex: 1 }}>
                                    <Typography variant="caption">Video Rate: {editForm.videoRate || 1}x</Typography>
                                    <input type="range" min={0.25} max={2} step={0.05} value={editForm.videoRate || 1} onChange={(e) => handleFormChange('videoRate', parseFloat(e.target.value))} style={{ width: '100%' }} aria-label={`Video rate: ${editForm.videoRate || 1}x`} />
                                </Box>
                                <Box sx={{ display: 'flex', flexDirection: 'column', minWidth: '100px', flex: 1 }}>
                                    <Typography variant="caption">Vol: {editForm.videoVolume ?? 50}%</Typography>
                                    <input type="range" min={0} max={100} step={1} value={editForm.videoVolume ?? 50} onChange={(e) => handleFormChange('videoVolume', parseInt(e.target.value))} style={{ width: '100%' }} aria-label={`Video volume: ${editForm.videoVolume ?? 50}%`} />
                                </Box>
                            </>
                        )}
                    </Box>
                )}
            </Paper>
        </Grid>
    );
}
