const list = document.getElementById('list');
const addBtn = document.getElementById('addBtn');

// Fetch instructors from API
async function fetchInstructors() {
  const res = await fetch('/api/instructors');
  return res.json();
}

// Render all instructors
async function render() {
  list.textContent = 'Loading...';
  const instructors = await fetchInstructors();

  if (!instructors.length) {
    list.textContent = 'No instructors yet.';
    return;
  }

  list.innerHTML = instructors.map(i => `
    <div class="instructor" id="i-${i.id}">
      <div class="instructor-header">
        <div>
          <strong>${i.name}</strong><br>
          <small>${i.qual || '—'} — ${i.phone || '—'}</small>
        </div>
        <div>
          <button class="view" data-id="${i.id}">👁 View</button>
          <button class="delete" data-id="${i.id}">✕</button>
        </div>
      </div>
      <div class="students" id="students-${i.id}" style="display: none;"></div>
    </div>
  `).join('');

  bindInstructorButtons();
}

// Bind event handlers to each instructor's buttons
function bindInstructorButtons() {
  document.querySelectorAll('.delete').forEach(btn => {
    btn.addEventListener('click', async e => {
      const id = e.target.dataset.id;
      const pass = document.getElementById('adminPass').value.trim();
      if (!pass) return alert('Admin password required');
      if (!confirm('Delete this instructor?')) return;
      await fetch(`/api/instructors/${id}`, { method: 'DELETE', headers: { 'x-admin-pass': pass }});
      render();
    });
  });

  document.querySelectorAll('.view').forEach(btn => {
    btn.addEventListener('click', async e => {
      const id = e.target.dataset.id;
      toggleStudents(id);
    });
  });
}

// Toggle student list view
async function toggleStudents(id) {
  const section = document.getElementById(`students-${id}`);
  if (section.style.display === 'block') {
    section.style.display = 'none';
    section.innerHTML = '';
    return;
  }

  const res = await fetch(`/api/instructors/${id}`);
  const instructor = await res.json();

  section.style.display = 'block';
  section.innerHTML = `
    <h4>Students</h4>
    ${instructor.students.length ? instructor.students.map(s => `
      <div class="student">
        <div>
          <strong>${s.name}</strong><br>
          <small>Booking: ${s.bookingDate ? new Date(s.bookingDate).toLocaleDateString() : '—'}</small><br>
          <small>Duration: ${s.duration || '—'}</small><br>
          <small>Attended: ${s.didAttend ? '✅ Yes' : '❌ No'}</small><br>
          <small>Attendance: ${s.attendance?.length || 0} sessions</small>
        </div>
        <div>
          <button class="mark" data-instructor="${id}" data-student="${s.id}">Mark Attendance</button>
        </div>
      </div>
    `).join('') : '<p>No students yet.</p>'}
    <div class="add-student-form">
      <input id="newStudent-${id}" placeholder="New student name" />
      <input id="bookDate-${id}" type="date" />
      <select id="duration-${id}">
        <option value="">Select Duration</option>
        <option value="3 months">3 months</option>
        <option value="6 months">6 months</option>
      </select>
      <button class="add-student" data-id="${id}">Add</button>
    </div>
    <button class="print-report" data-id="${id}">🖨 Print Schedule</button>
  `;

  // mark attendance
  section.querySelectorAll('.mark').forEach(btn => {
    btn.addEventListener('click', async e => {
      const instructorId = e.target.dataset.instructor;
      const studentId = e.target.dataset.student;
      const pass = document.getElementById('adminPass').value.trim();
      await fetch(`/api/instructors/${instructorId}/students/${studentId}/attendance`, {
        method: 'POST',
        headers: { 'x-admin-pass': pass }
      });
      toggleStudents(instructorId); // refresh
    });
  });

  // add student
  section.querySelector('.add-student').addEventListener('click', async e => {
    const instructorId = e.target.dataset.id;
    const name = document.getElementById(`newStudent-${instructorId}`).value.trim();
    const bookingDate = document.getElementById(`bookDate-${instructorId}`).value;
    const duration = document.getElementById(`duration-${instructorId}`).value;
    const pass = document.getElementById('adminPass').value.trim();

    if (!name) return alert('Student name required');
    if (!bookingDate) return alert('Booking date required');
    if (!duration) return alert('Duration required');

    await fetch(`/api/instructors/${instructorId}/students`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-admin-pass': pass },
      body: JSON.stringify({ name, bookingDate, duration })
    });
    toggleStudents(instructorId); // reload
  });

  // print schedule
  section.querySelector('.print-report').addEventListener('click', async e => {
    const instructorId = e.target.dataset.id;
    const pass = document.getElementById('adminPass').value.trim();
    const range = prompt('Enter range (1w, 2w, 1m, 2m):', '1w');
    let query = 'week';
    if (range === '2w') query = '2weeks';
    else if (range === '1m') query = 'month';
    else if (range === '2m') query = '2months';

    const res = await fetch(`/api/instructors/${instructorId}/report?range=${query}`, {
      headers: { 'x-admin-pass': pass }
    });
    const data = await res.json();

    const printWindow = window.open('', '_blank');
    printWindow.document.write(`<h2>Schedule for ${data.instructor}</h2>`);
    printWindow.document.write(`<p>Range: ${data.range}</p>`);
    if (!data.records.length) {
      printWindow.document.write('<p>No students in this period.</p>');
    } else {
      data.records.forEach(s => {
        printWindow.document.write(`
          <div>
            <strong>${s.name}</strong> - ${s.duration || 'N/A'}<br>
            <small>Booking: ${s.bookingDate ? new Date(s.bookingDate).toLocaleDateString() : '—'}</small><br>
            <small>Attended: ${s.didAttend ? '✅' : '❌'}</small>
          </div><hr>
        `);
      });
    }
    printWindow.print();
  });
}

// Add instructor
addBtn.addEventListener('click', async () => {
  const name = document.getElementById('name').value.trim();
  const qual = document.getElementById('qual').value.trim();
  const phone = document.getElementById('phone').value.trim();
  const pass = document.getElementById('adminPass').value.trim();
  if (!name) return alert('Name required');
  if (!pass) return alert('Admin password required');
  await fetch('/api/instructors', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-admin-pass': pass },
    body: JSON.stringify({ name, qual, phone })
  });
  document.getElementById('name').value = '';
  document.getElementById('qual').value = '';
  document.getElementById('phone').value = '';
  render();
});

render();
