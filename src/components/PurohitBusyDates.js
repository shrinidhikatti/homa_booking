import React, { useState } from 'react';
import {
  Box,
  Button,
  Typography,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  FormControlLabel,
  Switch,
  Alert,
  Chip,
  Tooltip
} from '@mui/material';
import { Add, Delete, EventBusy } from '@mui/icons-material';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { TimePicker } from '@mui/x-date-pickers/TimePicker';
import { renderMultiSectionDigitalClockTimeView } from '@mui/x-date-pickers/timeViewRenderers';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';
import { format, parseISO } from 'date-fns';
import { BOOKING_END_DATE } from '../config/constants';
import { addBusy, deleteBusy, toDateKey, describeBusy } from '../services/purohitBusyService';

const emptyForm = () => ({ purohitId: '', date: new Date(), fullDay: false, fromTime: null, toTime: null, note: '' });

// Scrolling hour / minute / AM-PM columns on phone and desktop (no ambiguous typed times)
const scrollClock = {
  hours: renderMultiSectionDigitalClockTimeView,
  minutes: renderMultiSectionDigitalClockTimeView,
  meridiem: renderMultiSectionDigitalClockTimeView
};
// Placeholders shown while empty: "hh:mm AM/PM" (library default is "hh:mm aa")
const timeLocaleText = {
  fieldHoursPlaceholder: () => 'hh',
  fieldMinutesPlaceholder: () => 'mm',
  fieldMeridiemPlaceholder: () => 'AM/PM'
};

// Clicking anywhere on the box opens the scrolling picker
const BusyTimePicker = ({ textFieldProps, ...props }) => {
  const [open, setOpen] = useState(false);
  return (
    <TimePicker
      {...props}
      open={open}
      onOpen={() => setOpen(true)}
      onClose={() => setOpen(false)}
      viewRenderers={scrollClock}
      timeSteps={{ minutes: 15 }}
      localeText={timeLocaleText}
      slotProps={{ textField: { fullWidth: true, required: true, onClick: () => setOpen(true), ...textFieldProps } }}
    />
  );
};
const minutesOfDay = (d) => d.getHours() * 60 + d.getMinutes();
const validTime = (d) => d instanceof Date && !isNaN(d);

// Purohit marks the days he is busy with his own homa/programme, so the office
// does not assign him a booking on those days. Admin sees (and can add for) everyone.
const PurohitBusyDates = ({ busyList, purohits, bookings, isPurohit, purohitId, onNotify }) => {
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState(emptyForm());
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(null);

  const visible = isPurohit ? busyList.filter(b => b.purohitId === purohitId) : busyList;
  const nameOf = (id) => purohits.find(p => p.id === id)?.name || id;
  const formPurohitId = isPurohit ? purohitId : form.purohitId;

  // Office bookings this purohit already has on the chosen date
  const clashingBookings = formPurohitId && form.date
    ? bookings.filter(b => {
        const d = b.date?.toDate ? b.date.toDate() : new Date(b.date);
        return b.purohitId === formPurohitId && b.status !== 'cancelled' && toDateKey(d) === toDateKey(form.date);
      })
    : [];
  const duplicate = formPurohitId && form.date && form.fullDay &&
    busyList.some(b => b.purohitId === formPurohitId && b.dateKey === toDateKey(form.date) && b.fullDay);

  const openForm = () => {
    setForm(emptyForm());
    setFormOpen(true);
  };

  const handleSave = async () => {
    if (!formPurohitId) return onNotify('Please select the purohit', 'error');
    if (!form.date || isNaN(form.date)) return onNotify('Please select a date', 'error');
    if (!form.fullDay) {
      if (!validTime(form.fromTime) || !validTime(form.toTime)) return onNotify('Select From and To time, or choose Full day', 'error');
      if (minutesOfDay(form.toTime) <= minutesOfDay(form.fromTime)) return onNotify('To time must be after From time', 'error');
    }
    setSaving(true);
    try {
      await addBusy({
        purohitId: formPurohitId,
        purohitName: nameOf(formPurohitId),
        date: form.date,
        fullDay: form.fullDay,
        fromTime: form.fromTime,
        toTime: form.toTime,
        note: form.note,
        createdBy: isPurohit ? 'purohit' : 'admin'
      });
      onNotify('Busy date saved. The office will see it while booking.');
      setFormOpen(false);
    } catch (e) {
      console.error('Error saving busy date:', e);
      onNotify('Could not save busy date', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    try {
      await deleteBusy(confirmDelete.id);
      onNotify('Busy date removed');
    } catch (e) {
      console.error('Error deleting busy date:', e);
      onNotify('Could not remove busy date', 'error');
    } finally {
      setConfirmDelete(null);
    }
  };

  return (
    <Box sx={{ p: { xs: 2, sm: 3 } }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1, mb: 1 }}>
        <Typography variant="h6" sx={{ fontWeight: 700, color: '#8B4513', display: 'flex', alignItems: 'center', gap: 1 }}>
          <EventBusy /> {isPurohit ? 'My Busy Dates' : 'Purohit Busy Dates'}
        </Typography>
        <Button variant="contained" startIcon={<Add />} onClick={openForm}>
          Mark Busy Date
        </Button>
      </Box>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        {isPurohit
          ? 'Add the days you have your own homa or programme. The office will see you as not available on those days while booking.'
          : 'Days purohits are not available. These purohits are blocked (full day) or flagged (part of day) in the booking form.'}
      </Typography>

      {visible.length === 0 ? (
        <Alert severity="info">No upcoming busy dates.</Alert>
      ) : (
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell sx={{ fontWeight: 700 }}>Date</TableCell>
                {!isPurohit && <TableCell sx={{ fontWeight: 700 }}>Purohit</TableCell>}
                <TableCell sx={{ fontWeight: 700 }}>Time</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Note</TableCell>
                <TableCell align="right" />
              </TableRow>
            </TableHead>
            <TableBody>
              {visible.map(b => (
                <TableRow key={b.id} hover>
                  <TableCell sx={{ whiteSpace: 'nowrap' }}>{format(parseISO(b.dateKey), 'dd MMM yyyy, EEE')}</TableCell>
                  {!isPurohit && <TableCell>{b.purohitName || nameOf(b.purohitId)}</TableCell>}
                  <TableCell>
                    {b.fullDay
                      ? <Chip size="small" color="error" label="Full day" />
                      : <Chip size="small" color="warning" label={b.timeText} />}
                  </TableCell>
                  <TableCell>{b.note}</TableCell>
                  <TableCell align="right">
                    <Tooltip title="Remove">
                      <IconButton size="small" color="error" onClick={() => setConfirmDelete(b)}>
                        <Delete fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {/* Add busy date */}
      <Dialog open={formOpen} onClose={() => setFormOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>Mark Busy Date</DialogTitle>
        <DialogContent>
          <LocalizationProvider dateAdapter={AdapterDateFns}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
              {!isPurohit && (
                <FormControl fullWidth required>
                  <InputLabel>Purohit</InputLabel>
                  <Select
                    value={form.purohitId}
                    label="Purohit"
                    onChange={(e) => setForm(f => ({ ...f, purohitId: e.target.value }))}
                  >
                    {purohits.map(p => <MenuItem key={p.id} value={p.id}>{p.name}</MenuItem>)}
                  </Select>
                </FormControl>
              )}
              <DatePicker
                label="Date"
                value={form.date}
                onChange={(date) => setForm(f => ({ ...f, date }))}
                minDate={new Date()}
                maxDate={BOOKING_END_DATE}
                slotProps={{ textField: { fullWidth: true, required: true } }}
              />
              <FormControlLabel
                control={<Switch checked={form.fullDay} onChange={(e) => setForm(f => ({ ...f, fullDay: e.target.checked }))} />}
                label="Busy the full day"
              />
              {!form.fullDay && (
                <Box sx={{ display: 'flex', gap: 2 }}>
                  <BusyTimePicker
                    label="From"
                    value={form.fromTime}
                    onChange={(fromTime) => setForm(f => ({ ...f, fromTime }))}
                  />
                  <BusyTimePicker
                    label="To"
                    value={form.toTime}
                    onChange={(toTime) => setForm(f => ({ ...f, toTime }))}
                    textFieldProps={{
                      error: validTime(form.fromTime) && validTime(form.toTime) && minutesOfDay(form.toTime) <= minutesOfDay(form.fromTime),
                      helperText: validTime(form.fromTime) && validTime(form.toTime) && minutesOfDay(form.toTime) <= minutesOfDay(form.fromTime) ? 'Must be after From' : ''
                    }}
                  />
                </Box>
              )}
              <TextField
                label="Note (optional)"
                value={form.note}
                onChange={(e) => setForm(f => ({ ...f, note: e.target.value }))}
                placeholder="e.g. Own homa at Hubballi"
              />
              {duplicate && (
                <Alert severity="info">This day is already marked as busy (full day).</Alert>
              )}
              {clashingBookings.length > 0 && (
                <Alert severity="warning">
                  {isPurohit ? 'You already have' : 'This purohit already has'} {clashingBookings.length} office booking(s) on this day
                  ({clashingBookings.map(b => b.slot).filter(Boolean).join(', ')}). Please inform the office.
                </Alert>
              )}
            </Box>
          </LocalizationProvider>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setFormOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleSave} disabled={saving || duplicate}>
            {saving ? 'Saving…' : 'Save'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Delete confirm */}
      <Dialog open={!!confirmDelete} onClose={() => setConfirmDelete(null)}>
        <DialogTitle>Remove busy date?</DialogTitle>
        <DialogContent>
          {confirmDelete && (
            <Typography>
              {format(parseISO(confirmDelete.dateKey), 'dd MMM yyyy')}
              {!isPurohit && ` – ${confirmDelete.purohitName || nameOf(confirmDelete.purohitId)}`}: {describeBusy(confirmDelete)}
            </Typography>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmDelete(null)}>Cancel</Button>
          <Button color="error" variant="contained" onClick={handleDelete}>Remove</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default PurohitBusyDates;
