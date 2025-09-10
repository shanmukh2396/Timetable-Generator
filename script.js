// Timetable Generator - cleaned & fixed version

// Data Structures
let subjects = JSON.parse(localStorage.getItem('subjects')) || [];
let classes = JSON.parse(localStorage.getItem('classes')) || [];
let facultyList = JSON.parse(localStorage.getItem('facultyList')) || [];
let rooms = JSON.parse(localStorage.getItem('rooms')) || [];
let allTimetables = JSON.parse(localStorage.getItem('allTimetables')) || {
    classes: {},
    teachers: {},
    rooms: {}
};
let currentView = 'class';
let currentSelection = null;

// Schedule configuration - Updated with Saturday and additional period
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const TIME_SLOTS = [
    { start: '8:00', end: '9:00', type: 'period' }, // Added period before short break
    { start: '9:00', end: '10:00', type: 'period' },
    { start: '10:00', end: '10:10', type: 'break', label: 'Short Break' },
    { start: '10:10', end: '11:10', type: 'period' },
    { start: '11:10', end: '12:10', type: 'period' },
    { start: '12:10', end: '13:10', type: 'lunch', label: 'Lunch Break' },
    { start: '13:10', end: '14:10', type: 'period' },
    { start: '14:10', end: '15:10', type: 'period' },
    { start: '15:10', end: '16:10', type: 'period' }
];

// Get only teaching periods (excluding breaks and lunch)
const TEACHING_PERIODS = TIME_SLOTS.filter(slot => slot.type === 'period');
const TOTAL_TEACHING_HOURS = DAYS.length * TEACHING_PERIODS.length;

// Initialize the application
function init() {
    loadFacultyDropdown();
    loadRoomDropdowns();
    loadClassesCheckboxes();
    renderAllTables();
    updateSelectors();
    renderSelectedTimetable();
    addScrollToTopButton();
    startAutoSave();
}
window.onload = init;

// --- DATA MANAGEMENT FUNCTIONS ---
function addSubject() {
    const name = document.getElementById('subjectName').value.trim();
    const facultyId = document.getElementById('subjectFaculty').value;
    const hours = parseInt(document.getElementById('subjectHours').value);

    const selectedClasses = [];
    const checkboxes = document.querySelectorAll('.class-checkbox input:checked');
    checkboxes.forEach(checkbox => {
        selectedClasses.push(checkbox.value);
    });

    if (!name || !facultyId || selectedClasses.length === 0 || !hours) {
        alert('Please fill all fields for the subject.');
        return;
    }

    const faculty = facultyList.find(f => f.id == facultyId);
    if (!faculty) {
        alert('Selected faculty not found.');
        return;
    }

    subjects.push({
        id: Date.now(),
        name,
        faculty: faculty.name,
        facultyId: facultyId,
        classIds: selectedClasses,
        hours,
        assignedHours: 0
    });
    saveData();
    renderSubjectsTable();
    clearSubjectForm();
}

function addClass() {
    const name = document.getElementById('className').value.trim();
    const roomId = document.getElementById('classRoom').value;

    if (!name) {
        alert('Please enter a class name.');
        return;
    }

    if (!roomId) {
        alert('Please select a room for the class.');
        return;
    }

    if (classes.some(c => c.name.toLowerCase() === name.toLowerCase())) {
        alert(`Class "${name}" already exists!`);
        return;
    }

    const room = rooms.find(r => r.id == roomId);
    if (!room) {
        alert('Selected room not found.');
        return;
    }

    classes.push({
        id: Date.now(),
        name,
        roomId: roomId,
        roomName: room.name
    });

    saveData();
    renderClassesTable();
    loadClassesCheckboxes();
    updateSelectors();

    document.getElementById('className').value = '';
    document.getElementById('classRoom').value = '';
    highlightNewItem('classesTable', name);
}

function addFaculty() {
    const name = document.getElementById('facultyName').value.trim();
    if (!name) {
        alert('Please enter a faculty name.');
        return;
    }

    if (facultyList.some(f => f.name.toLowerCase() === name.toLowerCase())) {
        alert(`Faculty "${name}" already exists!`);
        return;
    }

    facultyList.push({ id: Date.now(), name });
    saveData();
    renderFacultyTable();
    loadFacultyDropdown();
    document.getElementById('facultyName').value = '';
    highlightNewItem('facultyTable', name);
}

function addRoom() {
    const name = document.getElementById('roomName').value.trim();
    if (!name) {
        alert('Please enter a room name.');
        return;
    }

    if (rooms.some(r => r.name.toLowerCase() === name.toLowerCase())) {
        alert(`Room "${name}" already exists!`);
        return;
    }

    rooms.push({ id: Date.now(), name });
    saveData();
    renderRoomsTable();
    loadRoomDropdowns();
    document.getElementById('roomName').value = '';
    highlightNewItem('roomsTable', name);
}

function loadFacultyDropdown() {
    const facultyDropdown = document.getElementById('subjectFaculty');
    if (!facultyDropdown) return;
    facultyDropdown.innerHTML = '<option value="">Select Faculty</option>';

    facultyList.forEach(faculty => {
        const option = document.createElement('option');
        option.value = faculty.id;
        option.textContent = faculty.name;
        facultyDropdown.appendChild(option);
    });
}

function loadRoomDropdowns() {
    const classRoomDropdown = document.getElementById('classRoom');
    if (!classRoomDropdown) return;
    classRoomDropdown.innerHTML = '<option value="">Select Room</option>';

    rooms.forEach(room => {
        const option = document.createElement('option');
        option.value = room.id;
        option.textContent = room.name;
        classRoomDropdown.appendChild(option);
    });
}

function highlightNewItem(tableId, itemName) {
    const table = document.getElementById(tableId);
    if (!table) return;
    const rows = table.getElementsByTagName('tr');

    for (let i = 1; i < rows.length; i++) {
        const cells = rows[i].getElementsByTagName('td');
        if (cells[0].textContent === itemName) {
            rows[i].classList.add('highlight-new');
            setTimeout(() => {
                rows[i].classList.remove('highlight-new');
            }, 2000);
            break;
        }
    }
}

function deleteItem(arrayName, id) {
    if (arrayName === 'subjects') {
        subjects = subjects.filter(s => s.id !== id);
    } else if (arrayName === 'classes') {
        classes = classes.filter(c => c.id !== id);
    } else if (arrayName === 'faculty') {
        const subjectsUsingFaculty = subjects.filter(s => s.facultyId == id);
        if (subjectsUsingFaculty.length > 0) {
            alert(`Cannot delete faculty. They teach ${subjectsUsingFaculty.length} subject(s).`);
            return;
        }
        facultyList = facultyList.filter(f => f.id !== id);
    } else if (arrayName === 'rooms') {
        const classesUsingRoom = classes.filter(c => c.roomId == id);
        if (classesUsingRoom.length > 0) {
            alert(`Cannot delete room. It is assigned to ${classesUsingRoom.length} class(es).`);
            return;
        }
        rooms = rooms.filter(r => r.id !== id);
    }
    saveData();
    renderAllTables();
    loadFacultyDropdown();
    loadRoomDropdowns();
    loadClassesCheckboxes();
    updateSelectors();
}

// --- RENDERING FUNCTIONS ---
function loadClassesCheckboxes() {
    const container = document.getElementById('classesCheckboxContainer');
    if (!container) return;
    container.innerHTML = '';

    if (classes.length === 0) {
        container.innerHTML = '<p>No classes added yet.</p>';
        return;
    }

    classes.forEach(cls => {
        const div = document.createElement('div');
        div.className = 'class-checkbox';
        div.innerHTML = `
            <input type="checkbox" id="class-${cls.id}" value="${cls.id}">
            <label for="class-${cls.id}">${cls.name} (${cls.roomName})</label>
        `;
        container.appendChild(div);
    });
}

function updateSelectors() {
    const classSelector = document.getElementById('classSelector');
    const facultySelector = document.getElementById('facultySelector');

    if (classSelector) {
        classSelector.innerHTML = '';
        classes.forEach(cls => {
            const option = document.createElement('option');
            option.value = cls.id;
            option.textContent = `${cls.name} (${cls.roomName})`;
            classSelector.appendChild(option);
        });
    }

    if (facultySelector) {
        facultySelector.innerHTML = '';
        facultyList.forEach(faculty => {
            const option = document.createElement('option');
            option.value = faculty.id;
            option.textContent = faculty.name;
            facultySelector.appendChild(option);
        });
    }

    if (classes.length > 0 && !currentSelection) {
        currentSelection = classes[0].id;
    }
}

function renderAllTables() {
    renderSubjectsTable();
    renderClassesTable();
    renderFacultyTable();
    renderRoomsTable();
}

function renderSubjectsTable() {
    const tbody = document.querySelector('#subjectsTable tbody');
    if (!tbody) return;
    tbody.innerHTML = '';
    subjects.forEach(subject => {
        const classNames = subject.classIds.map(classId => {
            const cls = classes.find(c => c.id == classId);
            return cls ? `${cls.name} (${cls.roomName})` : 'N/A';
        }).join(', ');

        const status = subject.assignedHours > 0 ?
            `<span style="color: #27ae60;">✓ ${subject.assignedHours}/${subject.hours} hours assigned</span>` :
            '<span style="color: #e74c3c;">⨯ Not scheduled</span>';

        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${subject.name}</td>
            <td>${subject.faculty}</td>
            <td>${classNames}</td>
            <td>${subject.hours}</td>
            <td>${status}</td>
            <td><button class="delete-btn" onclick="deleteItem('subjects', ${subject.id})">Delete</button></td>
        `;
        tbody.appendChild(tr);
    });
}

function renderClassesTable() {
    const tbody = document.querySelector('#classesTable tbody');
    if (!tbody) return;
    tbody.innerHTML = '';
    classes.forEach(cls => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${cls.name}</td>
            <td>${cls.roomName}</td>
            <td><button class="delete-btn" onclick="deleteItem('classes', ${cls.id})">Delete</button></td>
        `;
        tbody.appendChild(tr);
    });
}

function renderFacultyTable() {
    const tbody = document.querySelector('#facultyTable tbody');
    if (!tbody) return;
    tbody.innerHTML = '';
    facultyList.forEach(faculty => {
        const subjectCount = subjects.filter(s => s.facultyId == faculty.id).length;
        const usageInfo = subjectCount > 0 ? ` (Teaches ${subjectCount} subject${subjectCount !== 1 ? 's' : ''})` : '';

        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${faculty.name}${usageInfo}</td>
            <td><button class="delete-btn" onclick="deleteItem('faculty', ${faculty.id})">Delete</button></td>
        `;
        tbody.appendChild(tr);
    });
}

function renderRoomsTable() {
    const tbody = document.querySelector('#roomsTable tbody');
    if (!tbody) return;
    tbody.innerHTML = '';
    rooms.forEach(room => {
        const classCount = classes.filter(c => c.roomId == room.id).length;
        const usageInfo = classCount > 0 ? ` (Used by ${classCount} class${classCount !== 1 ? 'es' : ''})` : '';

        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${room.name}${usageInfo}</td>
            <td><button class="delete-btn" onclick="deleteItem('rooms', ${room.id})">Delete</button></td>
        `;
        tbody.appendChild(tr);
    });
}

// --- TIMETABLE GENERATION ALGORITHM (fixed) ---
function generateTimetable() {
    if (subjects.length === 0 || classes.length === 0) {
        alert("Please add at least one subject and one class before generating.");
        return;
    }

    // Reset all data
    allTimetables = { classes: {}, teachers: {}, rooms: {} };
    subjects.forEach(subject => subject.assignedHours = 0);

    // Initialize timetables with empty arrays for teaching periods only
    function initializeTimetable() {
        const timetable = {};
        DAYS.forEach(day => {
            TIME_SLOTS.forEach((slot, timeIndex) => {
                if (slot.type === 'period') {
                    const key = `${day}-${timeIndex}`;
                    timetable[key] = [];
                }
            });
        });
        return timetable;
    }

    classes.forEach(cls => allTimetables.classes[cls.id] = initializeTimetable());
    facultyList.forEach(faculty => allTimetables.teachers[faculty.id] = initializeTimetable());
    rooms.forEach(room => allTimetables.rooms[room.id] = initializeTimetable());

    // Create availability maps for teaching periods only
    const teacherAvailability = {};
    const classAvailability = {};
    const roomAvailability = {};
    const studyPeriodsPerClassPerDay = {}; // Track study periods per class per day
    const subjectPeriodsPerClassPerDay = {}; // Track subject periods per class per day
    const doublePeriodSubjectsPerClassPerDay = {}; // Track which subject gets 2 periods per day per class

    // Initialize availability sets for teaching periods only
    facultyList.forEach(faculty => {
        teacherAvailability[faculty.id] = new Set();
        DAYS.forEach(day => {
            TIME_SLOTS.forEach((slot, periodIndex) => {
                if (slot.type === 'period') {
                    teacherAvailability[faculty.id].add(`${day}-${periodIndex}`);
                }
            });
        });
    });

    classes.forEach(cls => {
        classAvailability[cls.id] = new Set();
        studyPeriodsPerClassPerDay[cls.id] = {};
        subjectPeriodsPerClassPerDay[cls.id] = {};
        doublePeriodSubjectsPerClassPerDay[cls.id] = {};

        DAYS.forEach(day => {
            studyPeriodsPerClassPerDay[cls.id][day] = 0;
            subjectPeriodsPerClassPerDay[cls.id][day] = {};
            doublePeriodSubjectsPerClassPerDay[cls.id][day] = null;

            TIME_SLOTS.forEach((slot, periodIndex) => {
                if (slot.type === 'period') {
                    classAvailability[cls.id].add(`${day}-${periodIndex}`);
                    // ensure day maps exist for subjectPeriodsPerClassPerDay
                    subjectPeriodsPerClassPerDay[cls.id][day] = subjectPeriodsPerClassPerDay[cls.id][day] || {};
                }
            });
        });
    });

    rooms.forEach(room => {
        roomAvailability[room.id] = new Set();
        DAYS.forEach(day => {
            TIME_SLOTS.forEach((slot, periodIndex) => {
                if (slot.type === 'period') {
                    roomAvailability[room.id].add(`${day}-${periodIndex}`);
                }
            });
        });
    });

    // Sort subjects by difficulty (more hours first, then more classes)
    const sortedSubjects = [...subjects].sort((a, b) => {
        if (b.hours !== a.hours) return b.hours - a.hours;
        return b.classIds.length - a.classIds.length;
    });

    // Phase 1: Schedule all subjects for each class
    const maxIterations = 2000;
    let iterations = 0;
    let progress = true;

    while (progress && iterations < maxIterations) {
        progress = false;
        iterations++;

        sortedSubjects.forEach(subject => {
            if (subject.assignedHours >= subject.hours) return;

            subject.classIds.forEach(classId => {
                if (subject.assignedHours >= subject.hours) return;

                const cls = classes.find(c => c.id == classId);
                if (!cls) return;

                // Try to find available slot for this subject in this class
                // Try all available slots in random order to avoid patterns
                const availableSlots = Array.from(classAvailability[classId]);
                availableSlots.sort(() => Math.random() - 0.5);

                for (const slotKey of availableSlots) {
                    if (subject.assignedHours >= subject.hours) break;

                    const [day, periodIndex] = slotKey.split('-');
                    const key = `${day}-${periodIndex}`;

                    // Ensure maps exist
                    subjectPeriodsPerClassPerDay[classId][day] = subjectPeriodsPerClassPerDay[classId][day] || {};
                    const subjectPeriodsToday = subjectPeriodsPerClassPerDay[classId][day][subject.id] || 0;

                    const doublePeriodSubjectToday = doublePeriodSubjectsPerClassPerDay[classId][day];

                    // Apply constraint: at most one subject can have 2 periods per day
                    if (subjectPeriodsToday >= 1) {
                        if (doublePeriodSubjectToday !== null && doublePeriodSubjectToday !== subject.id) {
                            continue; // Another subject already has 2 periods today
                        }
                        if (subjectPeriodsToday >= 2) {
                            continue; // This subject already has max periods for this day
                        }
                    } else if (doublePeriodSubjectToday !== null) {
                        // If some other subject already has double period on this day, new subject can't be placed second time (since that would produce two double-subjects)
                        // but allow 1st period of subject
                        // continue; // commented so subject can have first period (but not second)
                    }

                    // Check all constraints
                    const isTeacherAvailable = teacherAvailability[subject.facultyId].has(key);
                    const isClassAvailable = classAvailability[classId].has(key);
                    const isRoomAvailable = roomAvailability[cls.roomId].has(key);

                    if (isTeacherAvailable && isClassAvailable && isRoomAvailable) {
                        // Create timetable entry
                        const timetableEntry = {
                            subject: subject.name,
                            faculty: subject.faculty,
                            room: cls.roomName,
                            roomId: cls.roomId,
                            classes: cls.name,
                            subjectId: subject.id
                        };

                        // Update all timetables
                        allTimetables.classes[classId][key].push({ ...timetableEntry });
                        allTimetables.teachers[subject.facultyId][key].push({ ...timetableEntry });
                        allTimetables.rooms[cls.roomId][key].push({
                            subject: subject.name,
                            faculty: subject.faculty,
                            classes: cls.name,
                            subjectId: subject.id
                        });

                        // Update availability
                        teacherAvailability[subject.facultyId].delete(key);
                        classAvailability[classId].delete(key);
                        roomAvailability[cls.roomId].delete(key);

                        // Update subject periods count for this day
                        if (!subjectPeriodsPerClassPerDay[classId][day][subject.id]) {
                            subjectPeriodsPerClassPerDay[classId][day][subject.id] = 0;
                        }
                        subjectPeriodsPerClassPerDay[classId][day][subject.id]++;

                        // Update double period subject if this is the second period
                        if (subjectPeriodsPerClassPerDay[classId][day][subject.id] === 2) {
                            doublePeriodSubjectsPerClassPerDay[classId][day] = subject.id;
                        }

                        subject.assignedHours++;
                        progress = true;
                    }
                }
            });
        });
    }

    // Phase 2: Fill empty teaching periods with additional activities
    classes.forEach(cls => {
        const classTimetable = allTimetables.classes[cls.id];
        const availableSlots = Array.from(classAvailability[cls.id]);

        availableSlots.forEach(slotKey => {
            const [day, periodIndex] = slotKey.split('-');
            const key = `${day}-${periodIndex}`;

            // Check if we've already added a study period for this class today
            const studyPeriodsToday = studyPeriodsPerClassPerDay[cls.id][day];

            // Add "Study Period" to empty teaching slots (only one per day per class)
            if (studyPeriodsToday < 1) {
                const timetableEntry = {
                    subject: "Study Period",
                    faculty: "Supervisor",
                    room: cls.roomName,
                    roomId: cls.roomId,
                    classes: cls.name,
                    subjectId: "study"
                };

                classTimetable[key].push({ ...timetableEntry });
                allTimetables.rooms[cls.roomId][key].push({
                    subject: "Study Period",
                    faculty: "Supervisor",
                    classes: cls.name,
                    subjectId: "study"
                });

                // Update study period count
                studyPeriodsPerClassPerDay[cls.id][day]++;
            } else {
                // Add "Free Period" if we already have a study period for the day
                const timetableEntry = {
                    subject: "Free Period",
                    faculty: "Supervisor",
                    room: cls.roomName,
                    roomId: cls.roomId,
                    classes: cls.name,
                    subjectId: "free"
                };

                classTimetable[key].push({ ...timetableEntry });
                allTimetables.rooms[cls.roomId][key].push({
                    subject: "Free Period",
                    faculty: "Supervisor",
                    classes: cls.name,
                    subjectId: "free"
                });
            }

            // Remove from availability
            classAvailability[cls.id].delete(key);
            roomAvailability[cls.roomId].delete(key);
        });
    });

    // Phase 3: Ensure each day has at least 6 teaching periods for each class
    classes.forEach(cls => {
        DAYS.forEach(day => {
            let teachingPeriodsCount = 0;

            // Count teaching periods for this day
            TIME_SLOTS.forEach((slot, periodIndex) => {
                if (slot.type === 'period') {
                    const key = `${day}-${periodIndex}`;
                    if (allTimetables.classes[cls.id][key] &&
                        allTimetables.classes[cls.id][key].length > 0 &&
                        allTimetables.classes[cls.id][key][0].subject !== "Free Period") {
                        teachingPeriodsCount++;
                    }
                }
            });

            // If less than 6 teaching periods, convert some free periods to study periods
            if (teachingPeriodsCount < 6) {
                let periodsToAdd = 6 - teachingPeriodsCount;

                TIME_SLOTS.forEach((slot, periodIndex) => {
                    if (slot.type === 'period' && periodsToAdd > 0) {
                        const key = `${day}-${periodIndex}`;
                        if (allTimetables.classes[cls.id][key] &&
                            allTimetables.classes[cls.id][key].length > 0 &&
                            allTimetables.classes[cls.id][key][0].subject === "Free Period") {

                            // Convert free period to study period
                            allTimetables.classes[cls.id][key][0].subject = "Study Period";
                            allTimetables.classes[cls.id][key][0].subjectId = "study";
                            periodsToAdd--;
                        }
                    }
                });
            }
        });
    });

    saveData();
    updateSelectors();
    renderAllTables();
    renderSelectedTimetable();
    generateAllClassTimetables();
    const downloadBtn = document.getElementById('downloadAllBtn');
    if (downloadBtn) downloadBtn.disabled = false;

    // Show generation statistics
    const assignedSubjects = subjects.filter(s => s.assignedHours > 0).length;
    const fullyAssignedSubjects = subjects.filter(s => s.assignedHours >= s.hours).length;
    const totalHoursAssigned = subjects.reduce((sum, s) => sum + s.assignedHours, 0);
    const totalHoursRequested = subjects.reduce((sum, s) => sum + s.hours, 0);

    let message = `Timetable generated successfully!\n\n`;
    message += `- ${fullyAssignedSubjects}/${subjects.length} subjects fully scheduled\n`;
    message += `- ${assignedSubjects}/${subjects.length} subjects partially scheduled\n`;
    message += `- ${totalHoursAssigned}/${totalHoursRequested} hours assigned\n\n`;

    if (fullyAssignedSubjects < subjects.length) {
        message += `Note: Some subjects could not be fully scheduled due to constraints.\n`;
        message += `Consider adjusting subject hours or adding more faculty.`;
    }

    alert(message);
}

// --- TIMETABLE RENDERING FUNCTIONS ---
function renderSelectedTimetable() {
    const container = document.getElementById('timetableOutput');
    if (!container) return;

    if (!allTimetables || Object.keys(allTimetables.classes).length === 0) {
        container.innerHTML = '<p>No timetable generated yet. Add data and click "Generate Timetable".</p>';
        return;
    }

    let selectedId;
    let title;
    let timetable;

    if (currentView === 'class') {
        selectedId = document.getElementById('classSelector') ? document.getElementById('classSelector').value : currentSelection;
        const selectedClass = classes.find(c => c.id == selectedId);
        title = selectedClass ? `${selectedClass.name} (${selectedClass.roomName})` : 'Class';
        timetable = allTimetables.classes[selectedId];
    } else {
        selectedId = document.getElementById('facultySelector') ? document.getElementById('facultySelector').value : currentSelection;
        const selectedFaculty = facultyList.find(f => f.id == selectedId);
        title = selectedFaculty ? selectedFaculty.name : 'Faculty';
        timetable = allTimetables.teachers[selectedId];
    }

    currentSelection = selectedId;

    let html = `
        <div class="timetable-header">
            <h2>${currentView === 'class' ? 'Class' : 'Faculty'} Timetable</h2>
            <h3>${title}</h3>
        </div>
    `;

    html += `<table class="week-timetable"><tr><th>Time</th>`;
    DAYS.forEach(day => html += `<th>${day}</th>`);
    html += `</tr>`;

    TIME_SLOTS.forEach((timeSlot, timeIndex) => {
        const timeLabel = `${timeSlot.start} - ${timeSlot.end}`;
        html += `<tr><td class="time-cell">${timeLabel}</td>`;

        DAYS.forEach(day => {
            const key = `${day}-${timeIndex}`;

            if (timeSlot.type !== 'period') {
                // For breaks and lunch, show them as fixed cells
                const cellClass = timeSlot.type === 'lunch' ? 'lunch-cell' : 'break-cell';
                html += `<td class="${cellClass}">${timeSlot.label || 'Break'}</td>`;
            } else {
                html += `<td>`;

                // Only show content for teaching periods
                if (timetable && timetable[key] && timetable[key].length > 0) {
                    timetable[key].forEach(entry => {
                        let displayText = '';
                        if (currentView === 'class') {
                            displayText = `<strong>${entry.subject}</strong><br>${entry.faculty}<br>${entry.room}`;
                        } else {
                            displayText = `<strong>${entry.subject}</strong><br>${entry.classes}<br>${entry.room}`;
                        }
                        const slotClass = currentView === 'faculty' ? 'slot faculty-view' : 'slot';
                        if (entry.subject === "Study Period") {
                            html += `<div class="${slotClass}" style="background: linear-gradient(135deg, #ffeaa7, #fdcb6e); border-left: 4px solid #e67e22;">${displayText}</div>`;
                        } else if (entry.subject === "Free Period") {
                            html += `<div class="${slotClass}" style="background: #f8f9fa; color: #999; font-style: italic;">${displayText}</div>`;
                        } else {
                            html += `<div class="${slotClass}">${displayText}</div>`;
                        }
                    });
                } else {
                    // Empty teaching period (shouldn't happen with our algorithm)
                    html += `<div class="slot" style="background: #f8f9fa; color: #999; font-style: italic;">
                        Free Period
                    </div>`;
                }
                html += `</td>`;
            }
        });
        html += `</tr>`;
    });

    html += `</table>`;
    container.innerHTML = html;
}

function generateAllClassTimetables() {
    const allTimetablesContainer = document.getElementById('allTimetablesContainer');
    const allClassTimetables = document.getElementById('allClassTimetables');

    if (!allTimetablesContainer || !allClassTimetables) return;

    allClassTimetables.innerHTML = '';

    if (classes.length === 0) {
        allTimetablesContainer.style.display = 'none';
        return;
    }

    allTimetablesContainer.style.display = 'block';

    // Add statistics panel
    const stats = calculateTimetableStatistics();
    const statsHTML = `
        <div class="timetable-stats">
            <h4>Timetable Generation Statistics</h4>
            <div class="stats-grid">
                <div class="stat-item">
                    <div class="stat-value">${stats.totalSubjects}</div>
                    <div class="stat-label">Total Subjects</div>
                </div>
                <div class="stat-item">
                    <div class="stat-value">${stats.scheduledSubjects}</div>
                    <div class="stat-label">Scheduled</div>
                </div>
                <div class="stat-item">
                    <div class="stat-value">${stats.totalHours}</div>
                    <div class="stat-label">Total Hours</div>
                </div>
                <div class="stat-item">
                    <div class="stat-value">${stats.assignedHours}</div>
                    <div class="stat-label">Assigned</div>
                </div>
            </div>
        </div>
    `;

    allClassTimetables.innerHTML = statsHTML;

    // Generate timetable for each class
    classes.forEach(cls => {
        const classTimetable = allTimetables.classes[cls.id];
        if (!classTimetable) return;

        const timetableDiv = document.createElement('div');
        timetableDiv.className = 'class-timetable';
        timetableDiv.id = `timetable-${cls.id}`;

        // Calculate class-specific statistics
        const classHours = calculateClassHours(cls.id);
        const classSubjects = new Set();

        let html = `
            <div class="class-timetable-header">
                <h3>${cls.name}</h3>
                <h4>Room: ${cls.roomName} | ${classHours} teaching hours</h4>
            </div>
            <table class="compact-timetable"><tr><th>Time</th>`;

        DAYS.forEach(day => html += `<th>${day}</th>`);
        html += `</tr>`;

        TIME_SLOTS.forEach((timeSlot, timeIndex) => {
            const timeLabel = `${timeSlot.start} - ${timeSlot.end}`;
            html += `<tr><td class="compact-time-cell">${timeLabel}</td>`;

            DAYS.forEach(day => {
                const key = `${day}-${timeIndex}`;

                if (timeSlot.type !== 'period') {
                    // Breaks and lunch
                    const cellClass = timeSlot.type === 'lunch' ? 'lunch-cell' : 'break-cell';
                    html += `<td class="${cellClass}">${timeSlot.label || 'Break'}</td>`;
                } else {
                    html += `<td>`;

                    // Teaching periods
                    if (classTimetable[key] && classTimetable[key].length > 0) {
                        classTimetable[key].forEach(entry => {
                            classSubjects.add(entry.subject);
                            if (entry.subject === "Study Period") {
                                html += `<div class="compact-slot" style="background: linear-gradient(135deg, #ffeaa7, #fdcb6e); border-left: 3px solid #e67e22;">
                                    <strong>${entry.subject}</strong>
                                    ${entry.faculty}
                                    <span class="room-availability">${entry.room}</span>
                                </div>`;
                            } else if (entry.subject === "Free Period") {
                                html += `<div class="compact-slot" style="background: #f8f9fa; color: #999; font-style: italic;">
                                    <strong>${entry.subject}</strong>
                                    ${entry.faculty}
                                    <span class="room-availability">${entry.room}</span>
                                </div>`;
                            } else {
                                html += `<div class="compact-slot">
                                    <strong>${entry.subject}</strong>
                                    ${entry.faculty}
                                    <span class="room-availability">${entry.room}</span>
                                </div>`;
                            }
                        });
                    }
                    html += `</td>`;
                }
            });
            html += `</tr>`;
        });

        html += `</table>`;
        html += `<div class="timetable-actions">
            <button class="download-class-btn" onclick="downloadClassTimetable('${cls.id}')">
                Download ${cls.name} Timetable
            </button>
            <span class="class-stats">${classSubjects.size} subjects | ${classHours} hours</span>
        </div>`;

        timetableDiv.innerHTML = html;
        allClassTimetables.appendChild(timetableDiv);
    });
}

// --- STATISTICS & DOWNLOAD HELPERS ---
function calculateTimetableStatistics() {
    const totalSubjects = subjects.length;
    const scheduledSubjects = subjects.filter(s => s.assignedHours > 0).length;
    const totalHours = subjects.reduce((sum, s) => sum + s.hours, 0);
    const assignedHours = subjects.reduce((sum, s) => sum + s.assignedHours, 0);

    return {
        totalSubjects,
        scheduledSubjects,
        totalHours,
        assignedHours
    };
}

function calculateClassHours(classId) {
    const classTimetable = allTimetables.classes[classId];
    if (!classTimetable) return 0;

    let hours = 0;
    DAYS.forEach(day => {
        TIME_SLOTS.forEach((slot, periodIndex) => {
            if (slot.type === 'period') {
                const key = `${day}-${periodIndex}`;
                if (classTimetable[key] && classTimetable[key].length > 0) {
                    hours++;
                }
            }
        });
    });

    return hours;
}

// Requires html2canvas included in the page for these download functions to work
function downloadClassTimetable(classId) {
    const cls = classes.find(c => c.id == classId);
    if (!cls) return;

    const timetableElement = document.getElementById(`timetable-${classId}`);
    if (!timetableElement) {
        alert('Timetable element not found for this class.');
        return;
    }

    if (typeof html2canvas === 'undefined') {
        alert('html2canvas not found. Include html2canvas library to enable downloads.');
        return;
    }

    html2canvas(timetableElement).then(canvas => {
        const link = document.createElement('a');
        link.download = `${cls.name}-${cls.roomName}-timetable-${new Date().toISOString().slice(0,10)}.png`;
        link.href = canvas.toDataURL('image/png');
        link.click();
    });
}

function downloadAllTimetables() {
    if (classes.length === 0) return;

    const container = document.createElement('div');
    container.style.padding = '20px';
    container.style.background = 'white';
    container.style.fontFamily = 'Arial, sans-serif';

    // Add header
    const header = document.createElement('div');
    header.style.textAlign = 'center';
    header.style.marginBottom = '30px';
    header.innerHTML = `
        <h1 style="color: #2c3e50; margin-bottom: 10px;">All Class Timetables</h1>
        <p style="color: #7f8c8d;">Generated on ${new Date().toLocaleDateString()}</p>
    `;
    container.appendChild(header);

    // Add statistics
    const stats = calculateTimetableStatistics();
    const statsDiv = document.createElement('div');
    statsDiv.style.background = '#f8f9fa';
    statsDiv.style.padding = '15px';
    statsDiv.style.borderRadius = '8px';
    statsDiv.style.marginBottom = '20px';
    statsDiv.style.display = 'grid';
    statsDiv.style.gridTemplateColumns = 'repeat(4, 1fr)';
    statsDiv.style.gap = '10px';
    statsDiv.style.textAlign = 'center';

    statsDiv.innerHTML = `
        <div>
            <div style="font-size: 1.5em; font-weight: bold; color: #2c3e50;">${stats.totalSubjects}</div>
            <div style="font-size: 0.9em; color: #7f8c8d;">Total Subjects</div>
        </div>
        <div>
            <div style="font-size: 1.5em; font-weight: bold; color: #27ae60;">${stats.scheduledSubjects}</div>
            <div style="font-size: 0.9em; color: #7f8c8d;">Scheduled</div>
        </div>
        <div>
            <div style="font-size: 1.5em; font-weight: bold; color: #2c3e50;">${stats.totalHours}</div>
            <div style="font-size: 0.9em; color: #7f8c8d;">Total Hours</div>
        </div>
        <div>
            <div style="font-size: 1.5em; font-weight: bold; color: #27ae60;">${stats.assignedHours}</div>
            <div style="font-size: 0.9em; color: #7f8c8d;">Assigned</div>
        </div>
    `;
    container.appendChild(statsDiv);

    // Add each class timetable (simple rendering)
    classes.forEach(cls => {
        const classTimetable = allTimetables.classes[cls.id];
        if (!classTimetable) return;

        const timetableDiv = document.createElement('div');
        timetableDiv.style.marginBottom = '40px';
        timetableDiv.style.pageBreakInside = 'avoid';

        // Class header
        const classHeader = document.createElement('div');
        classHeader.style.background = '#667eea';
        classHeader.style.color = 'white';
        classHeader.style.padding = '15px';
        classHeader.style.borderRadius = '8px';
        classHeader.style.marginBottom = '15px';
        classHeader.style.textAlign = 'center';
        classHeader.innerHTML = `
            <h2 style="margin: 0; font-size: 1.5em;">${cls.name}</h2>
            <h3 style="margin: 5px 0 0 0; font-size: 1.1em; opacity: 0.9;">Room: ${cls.roomName}</h3>
        `;
        timetableDiv.appendChild(classHeader);

        // Timetable table
        const table = document.createElement('table');
        table.style.width = '100%';
        table.style.borderCollapse = 'collapse';
        table.style.fontSize = '12px';
        table.style.marginBottom = '15px';

        // Table header
        let tableHTML = '<tr><th style="background: #2c3e50; color: white; padding: 12px; text-align: center;">Time</th>';
        DAYS.forEach(day => {
            tableHTML += `<th style="background: #2c3e50; color: white; padding: 12px; text-align: center;">${day}</th>`;
        });
        tableHTML += '</tr>';

        // Table rows
        TIME_SLOTS.forEach((timeSlot, timeIndex) => {
            const timeLabel = `${timeSlot.start} - ${timeSlot.end}`;
            tableHTML += `<tr><td style="background: #f8f9fa; font-weight: bold; padding: 10px; text-align: center;">${timeLabel}</td>`;

            DAYS.forEach(day => {
                const key = `${day}-${timeIndex}`;

                if (timeSlot.type !== 'period') {
                    // Breaks and lunch
                    const bgColor = timeSlot.type === 'lunch' ? '#ffeaa7' : '#fff3cd';
                    const color = timeSlot.type === 'lunch' ? '#d35400' : '#856404';
                    tableHTML += `<td style="background: ${bgColor}; color: ${color}; font-style: italic; padding: 10px; text-align: center;">${timeSlot.label || 'Break'}</td>`;
                } else {
                    tableHTML += `<td style="border: 1px solid #ddd; padding: 8px; vertical-align: top; height: 60px;">`;

                    // Teaching periods
                    if (classTimetable[key] && classTimetable[key].length > 0) {
                        classTimetable[key].forEach(entry => {
                            if (entry.subject === "Study Period") {
                                tableHTML += `
                                    <div style="background: #ffeaa7; padding: 6px; margin-bottom: 4px; border-left: 3px solid #e67e22; border-radius: 4px;">
                                        <strong style="display: block; font-size: 11px;">${entry.subject}</strong>
                                        <span style="font-size: 10px;">${entry.faculty}</span>
                                        <br>
                                        <small style="font-size: 9px; color: #666;">${entry.room}</small>
                                    </div>
                                `;
                            } else if (entry.subject === "Free Period") {
                                tableHTML += `
                                    <div style="background: #f8f9fa; padding: 6px; margin-bottom: 4px; border-left: 3px solid #bdc3c7; border-radius: 4px;">
                                        <strong style="display: block; font-size: 11px;">${entry.subject}</strong>
                                        <span style="font-size: 10px;">${entry.faculty}</span>
                                        <br>
                                        <small style="font-size: 9px; color: #666;">${entry.room}</small>
                                    </div>
                                `;
                            } else {
                                tableHTML += `
                                    <div style="background: #e8f4fc; padding: 6px; margin-bottom: 4px; border-left: 3px solid #3498db; border-radius: 4px;">
                                        <strong style="display: block; font-size: 11px;">${entry.subject}</strong>
                                        <span style="font-size: 10px;">${entry.faculty}</span>
                                        <br>
                                        <small style="font-size: 9px; color: #666;">${entry.room}</small>
                                    </div>
                                `;
                            }
                        });
                    }
                    tableHTML += `</td>`;
                }
            });
            tableHTML += `</tr>`;
        });

        table.innerHTML = tableHTML;
        timetableDiv.appendChild(table);
        container.appendChild(timetableDiv);
    });

    if (typeof html2canvas === 'undefined') {
        alert('html2canvas not found. Include html2canvas to enable image download for all timetables.');
        return;
    }

    // Download as image
    html2canvas(container, {
        scale: 2,
        useCORS: true,
        logging: false
    }).then(canvas => {
        const link = document.createElement('a');
        link.download = `all-class-timetables-${new Date().toISOString().slice(0,10)}.png`;
        link.href = canvas.toDataURL('image/png');
        link.click();
    });
}

// --- UTILITY FUNCTIONS ---
function saveData() {
    localStorage.setItem('subjects', JSON.stringify(subjects));
    localStorage.setItem('classes', JSON.stringify(classes));
    localStorage.setItem('facultyList', JSON.stringify(facultyList));
    localStorage.setItem('rooms', JSON.stringify(rooms));
    localStorage.setItem('allTimetables', JSON.stringify(allTimetables));
}

function clearSubjectForm() {
    const sName = document.getElementById('subjectName');
    const sFaculty = document.getElementById('subjectFaculty');
    const sHours = document.getElementById('subjectHours');

    if (sName) sName.value = '';
    if (sFaculty) sFaculty.value = '';
    if (sHours) sHours.value = '';

    const checkboxes = document.querySelectorAll('.class-checkbox input');
    checkboxes.forEach(checkbox => {
        checkbox.checked = false;
    });
}

function clearAllData() {
    if (confirm('Are you sure you want to delete ALL data? This cannot be undone.')) {
        localStorage.clear();
        subjects = [];
        classes = [];
        facultyList = [];
        rooms = [];
        allTimetables = { classes: {}, teachers: {}, rooms: {} };
        renderAllTables();
        loadFacultyDropdown();
        loadRoomDropdowns();
        loadClassesCheckboxes();
        updateSelectors();
        const out = document.getElementById('timetableOutput');
        if (out) out.innerHTML = '<p>No timetable generated yet. Add data and click "Generate Timetable".</p>';
        const dl = document.getElementById('downloadAllBtn');
        if (dl) dl.disabled = true;
        const toggle = document.getElementById('viewToggle');
        if (toggle) toggle.checked = false;
        currentView = 'class';
        currentSelection = null;
        const allCont = document.getElementById('allTimetablesContainer');
        if (allCont) allCont.style.display = 'none';
    }
}

function toggleTimetableView() {
    const toggle = document.getElementById('viewToggle');
    currentView = toggle && toggle.checked ? 'faculty' : 'class';

    const classSelectorContainer = document.getElementById('classSelectorContainer');
    const facultySelectorContainer = document.getElementById('facultySelectorContainer');
    if (classSelectorContainer) classSelectorContainer.style.display = currentView === 'class' ? 'flex' : 'none';
    if (facultySelectorContainer) facultySelectorContainer.style.display = currentView === 'faculty' ? 'flex' : 'none';

    renderSelectedTimetable();
}

// Scroll to top functionality
window.onscroll = function() {
    const scrollBtn = document.getElementById('scrollToTop');
    if (!scrollBtn) return;

    if (document.body.scrollTop > 200 || document.documentElement.scrollTop > 200) {
        scrollBtn.style.display = 'flex';
    } else {
        scrollBtn.style.display = 'none';
    }
};

function scrollToTop() {
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function addScrollToTopButton() {
    const existingBtn = document.getElementById('scrollToTop');
    if (existingBtn) existingBtn.remove();

    const scrollBtn = document.createElement('button');
    scrollBtn.id = 'scrollToTop';
    scrollBtn.className = 'scroll-to-top';
    scrollBtn.innerHTML = '↑';
    scrollBtn.onclick = scrollToTop;
    scrollBtn.style.display = 'none';
    document.body.appendChild(scrollBtn);
}

// Timetable validation function
function validateTimetable() {
    if (!allTimetables || Object.keys(allTimetables.classes).length === 0) {
        alert('No timetable generated yet.');
        return false;
    }

    let isValid = true;
    const issues = [];

    // Check for teacher conflicts
    facultyList.forEach(faculty => {
        const facultyTimetable = allTimetables.teachers[faculty.id];
        if (!facultyTimetable) return;

        DAYS.forEach(day => {
            TIME_SLOTS.forEach((slot, periodIndex) => {
                if (slot.type === 'period') {
                    const key = `${day}-${periodIndex}`;
                    if (facultyTimetable[key] && facultyTimetable[key].length > 1) {
                        isValid = false;
                        issues.push(`Teacher ${faculty.name} has conflict on ${day} at ${slot.start}`);
                    }
                }
            });
        });
    });

    // Check for room conflicts
    rooms.forEach(room => {
        const roomTimetable = allTimetables.rooms[room.id];
        if (!roomTimetable) return;

        DAYS.forEach(day => {
            TIME_SLOTS.forEach((slot, periodIndex) => {
                if (slot.type === 'period') {
                    const key = `${day}-${periodIndex}`;
                    if (roomTimetable[key] && roomTimetable[key].length > 1) {
                        isValid = false;
                        issues.push(`Room ${room.name} has conflict on ${day} at ${slot.start}`);
                    }
                }
            });
        });
    });

    // Check for at least 6 teaching periods per day per class
    classes.forEach(cls => {
        DAYS.forEach(day => {
            let teachingPeriods = 0;
            TIME_SLOTS.forEach((slot, periodIndex) => {
                if (slot.type === 'period') {
                    const key = `${day}-${periodIndex}`;
                    if (allTimetables.classes[cls.id][key] &&
                        allTimetables.classes[cls.id][key].length > 0 &&
                        allTimetables.classes[cls.id][key][0].subject !== "Free Period") {
                        teachingPeriods++;
                    }
                }
            });

            if (teachingPeriods < 6) {
                isValid = false;
                issues.push(`Class ${cls.name} has only ${teachingPeriods} teaching periods on ${day} (minimum 6 required)`);
            }
        });
    });

    // Check for maximum one study period per day per class
    classes.forEach(cls => {
        DAYS.forEach(day => {
            let studyPeriods = 0;
            TIME_SLOTS.forEach((slot, periodIndex) => {
                if (slot.type === 'period') {
                    const key = `${day}-${periodIndex}`;
                    if (allTimetables.classes[cls.id][key] &&
                        allTimetables.classes[cls.id][key].length > 0 &&
                        allTimetables.classes[cls.id][key][0].subject === "Study Period") {
                        studyPeriods++;
                    }
                }
            });

            if (studyPeriods > 1) {
                isValid = false;
                issues.push(`Class ${cls.name} has ${studyPeriods} study periods on ${day} (maximum 1 allowed)`);
            }
        });
    });

    // Check for maximum 2 periods per subject per day per class
    classes.forEach(cls => {
        DAYS.forEach(day => {
            const subjectCounts = {};

            TIME_SLOTS.forEach((slot, periodIndex) => {
                if (slot.type === 'period') {
                    const key = `${day}-${periodIndex}`;
                    if (allTimetables.classes[cls.id][key] &&
                        allTimetables.classes[cls.id][key].length > 0) {

                        const entry = allTimetables.classes[cls.id][key][0];
                        if (entry.subjectId && entry.subjectId !== "study" && entry.subjectId !== "free") {
                            if (!subjectCounts[entry.subjectId]) {
                                subjectCounts[entry.subjectId] = 0;
                            }
                            subjectCounts[entry.subjectId]++;
                        }
                    }
                }
            });

            // Check if any subject has more than 2 periods in a day
            for (const subjectId in subjectCounts) {
                if (subjectCounts[subjectId] > 2) {
                    const subject = subjects.find(s => s.id == subjectId);
                    if (subject) {
                        isValid = false;
                        issues.push(`Class ${cls.name} has ${subjectCounts[subjectId]} periods for ${subject.name} on ${day} (maximum 2 allowed)`);
                    }
                }
            }
        });
    });

    // Check for at most one subject with 2 periods per day per class
    classes.forEach(cls => {
        DAYS.forEach(day => {
            let subjectsWithTwoPeriods = 0;
            const subjectCounts = {};

            TIME_SLOTS.forEach((slot, periodIndex) => {
                if (slot.type === 'period') {
                    const key = `${day}-${periodIndex}`;
                    if (allTimetables.classes[cls.id][key] &&
                        allTimetables.classes[cls.id][key].length > 0) {

                        const entry = allTimetables.classes[cls.id][key][0];
                        if (entry.subjectId && entry.subjectId !== "study" && entry.subjectId !== "free") {
                            if (!subjectCounts[entry.subjectId]) {
                                subjectCounts[entry.subjectId] = 0;
                            }
                            subjectCounts[entry.subjectId]++;
                        }
                    }
                }
            });

            // Count how many subjects have 2 periods
            for (const subjectId in subjectCounts) {
                if (subjectCounts[subjectId] === 2) {
                    subjectsWithTwoPeriods++;
                }
            }

            if (subjectsWithTwoPeriods > 1) {
                isValid = false;
                issues.push(`Class ${cls.name} has ${subjectsWithTwoPeriods} subjects with 2 periods on ${day} (maximum 1 allowed)`);
            }
        });
    });

    if (!isValid) {
        alert('Timetable validation failed:\n' + issues.join('\n'));
    } else {
        alert('Timetable validation passed! No conflicts found.');
    }

    return isValid;
}

// Auto-save functionality
let autoSaveInterval;
function startAutoSave() {
    if (autoSaveInterval) clearInterval(autoSaveInterval);
    autoSaveInterval = setInterval(() => {
        if (subjects.length > 0 || classes.length > 0 || facultyList.length > 0 || rooms.length > 0) {
            saveData();
            console.log('Auto-saved data');
        }
    }, 30000); // Save every 30 seconds
}

// Enhanced error handling
window.addEventListener('error', function(e) {
    console.error('JavaScript error:', e.error || e);
    alert('An error occurred. Please check the console for details.');
});

// Responsive layout adjustments
function handleResponsiveLayout() {
    const width = window.innerWidth;
    const container = document.querySelector('.container');

    if (!container) return;

    if (width < 768) {
        container.style.padding = '10px';
    } else {
        container.style.padding = '20px';
    }
}

// Initialize responsive layout
handleResponsiveLayout();
window.addEventListener('resize', handleResponsiveLayout);

// Enhanced data validation
function validateSubjectData(subject) {
    const errors = [];

    if (!subject.name || subject.name.trim().length === 0) {
        errors.push('Subject name is required');
    }

    if (!subject.facultyId) {
        errors.push('Faculty is required');
    }

    if (!subject.classIds || subject.classIds.length === 0) {
        errors.push('At least one class must be selected');
    }

    if (!subject.hours || subject.hours < 1 || subject.hours > 40) {
        errors.push('Hours per week must be between 1 and 40');
    }

    return errors;
}

// Enhanced addSubject with validation
function addSubjectWithValidation() {
    const name = document.getElementById('subjectName').value.trim();
    const facultyId = document.getElementById('subjectFaculty').value;
    const hours = parseInt(document.getElementById('subjectHours').value);

    const selectedClasses = [];
    const checkboxes = document.querySelectorAll('.class-checkbox input:checked');
    checkboxes.forEach(checkbox => {
        selectedClasses.push(checkbox.value);
    });

    const subjectData = {
        name,
        facultyId,
        classIds: selectedClasses,
        hours
    };

    const errors = validateSubjectData(subjectData);

    if (errors.length > 0) {
        alert('Please fix the following errors:\n' + errors.join('\n'));
        return;
    }

    addSubject();
}

// Final initialization log
console.log('Timetable Generator initialized successfully');
