/* Qwerty Labs forms.

   The questions are written in each page's HTML, so you can read a form from top
   to bottom there. This file adds what HTML cannot do on its own:

     1. show or hide follow-up questions
     2. add or remove a child on the enrolment forms
     3. check the answers and point to the first one that needs attention
     4. show the answers back for review
     5. let the mascot comment as you go

   Source: existing QwertyKids Fluent Forms enrolment and EOI exports (Nov 2026).
   Deliberately no backend, localStorage, fetch, submission, booking or payment. */
(function () {
  'use strict';

  const app = document.querySelector('[data-form-app]');
  if (!app) return;

  // Which form is this? classes, camps, interest-kids, interest-teen-classes, adult or contact.
  const kind = app.dataset.form;
  const isEnrolment = kind === 'classes' || kind === 'camps';
  const isClassInterest = kind.startsWith('interest-');

  const form = app.querySelector('form');
  const review = app.querySelector('.form-done');
  const speech = document.querySelector('[data-form-mascot] [data-lab-speech]');
  const title = document.getElementById('form-heading');
  const originalTitle = title ? title.textContent : '';
  const requiredHint = document.getElementById('form-required-hint');

  /* Small helpers for reading the form.
     A function lets us describe a job once and reuse it. */
  const find = (selector) => form.querySelector(selector);
  const findAll = (selector) => Array.from(form.querySelectorAll(selector));
  // A question counts only when it exists and isn't inside a switched-off fieldset.
  const isOn = (field) => Boolean(field) && !field.matches(':disabled');
  // The words of a label, without the "required" star.
  const wordsOf = (element) => element.textContent.trim().replace(/\s*\*$/, '');


  /* 1. Follow-up questions ---------------------------------------------------
     The form is having a conversation with you, one answer at a time. */

  // A hidden fieldset is also disabled, so the browser ignores everything inside it.
  function show(fieldset, visible) {
    fieldset.hidden = !visible;
    fieldset.disabled = !visible;
  }

  // data-show-if-yes names one tick box (its id) or a set of Yes / No buttons (their name).
  function saidYes(question) {
    const answer = find(`#${question}:checked`) || find(`input[name="${question}"]:checked`);
    return Boolean(answer) && answer.value === 'yes';
  }

  // State is what the program knows right now. Look at the answers so far and
  // decide which questions to ask. Returning families choose a camp age group
  // without re-entering birth details.
  function updateQuestions() {
    const family = find('input[name="family-type"]:checked');
    const returning = Boolean(family) && family.value === 'returning';
    findAll('.form-new-family').forEach((box) => show(box, !returning));
    findAll('.form-returning-only').forEach((box) => show(box, returning));
    findAll('[data-show-if-yes]').forEach((box) => show(box, saidYes(box.dataset.showIfYes)));
    if (kind === 'camps') updateCampHours();
  }

  // Show the camp hours that apply. Until every child has an age group, show both.
  function updateCampHours() {
    const ages = findAll('select[name$="-camp-age"]').map((select) => select.value);
    const undecided = ages.includes('');
    find('#kids-camp-hours').hidden = !ages.includes('kids') && !undecided;
    find('#teens-camp-hours').hidden = !ages.includes('teens') && !undecided;
    const extendedHours = find('#kids-extended-hours');
    show(extendedHours, ages.includes('kids'));
    if (extendedHours.hidden) find('#extended-hours').checked = false;
  }

  // Birth years depend on today's date (or the camp year), so they are added here.
  function addBirthYears(container) {
    container.querySelectorAll('select[data-youngest]').forEach((select) => {
      const year = Number(select.dataset.campYear) || new Date().getFullYear();
      for (let born = year - select.dataset.youngest; born >= year - select.dataset.oldest; born -= 1) {
        select.add(new Option(born, born));
      }
    });
  }


  /* 2. Children (enrolment forms) --------------------------------------------
     The questions about one child are in <template id="child-template">.
     Each copy gets its own number, so every field keeps a unique id. */
  const childList = find('#form-children');
  const MAX_CHILDREN = 3;

  function addChild() {
    const index = childList.children.length;
    const questions = document.getElementById('child-template').innerHTML
      .replaceAll('__INDEX__', index)
      .replaceAll('__NUMBER__', index + 1);
    childList.insertAdjacentHTML('beforeend', questions);
    addBirthYears(childList.lastElementChild);
    updateChildButtons();
  }

  function removeLastChild() {
    childList.lastElementChild.remove();
    updateChildButtons();
  }

  function updateChildButtons() {
    const count = childList.children.length;
    find('#form-add-child').hidden = count >= MAX_CHILDREN;
    find('#form-remove-child').hidden = count <= 1;
  }


  /* 3. Checking answers ------------------------------------------------------
     Check the visible questions and explain the first problem we find.
     Most messages are written beside their question in the HTML (data-error). */
  const PHONE_MESSAGE = 'Enter an Australian mobile number, such as 0412 345 678.';

  const isAustralianMobile = (number) => /^(?:04\d{8}|\+614\d{8}|614\d{8})$/.test(number.replace(/[\s()-]/g, ''));
  const simplified = (words) => words.trim().replace(/\s+/g, ' ').toLowerCase();
  const digitsOf = (number) => number.replace(/\D/g, '').replace(/^61/, '0');

  // The two contacts need to be different people who can each be reached.
  function secondaryContactProblem(field) {
    const valueOf = (id) => find(`#${id}`).value;
    const match = (a, b) => simplified(valueOf(a)) === simplified(valueOf(b));

    if (field.id === 'secondary-first' && match('parent-first', 'secondary-first') && match('parent-last', 'secondary-last')) {
      return 'Please give a different person as your secondary contact.';
    }
    if (field.id === 'secondary-phone' && digitsOf(valueOf('parent-phone')) === digitsOf(field.value)) {
      return 'The secondary contact needs their own mobile number.';
    }
    if (field.id === 'secondary-email' && match('parent-email', 'secondary-email')) {
      return 'The secondary contact needs a different email address.';
    }
    return '';
  }

  // What is wrong with one question? Returns '' when nothing is.
  function problemWith(question) {
    if (!isOn(question)) return '';
    // A group of tick boxes needs at least one tick.
    if (question.matches('fieldset')) return question.querySelector('input:checked') ? '' : question.dataset.error;
    if (question.validity.valueMissing) return question.dataset.error;
    if (!question.validity.valid) return question.dataset.errorInvalid;
    if (question.type === 'tel' && (question.required || question.value.trim()) && !isAustralianMobile(question.value)) {
      return PHONE_MESSAGE;
    }
    return question.id.startsWith('secondary-') ? secondaryContactProblem(question) : '';
  }

  // Questions are checked in page order, so we stop at the highest problem on the page.
  function firstProblem() {
    for (const question of findAll('fieldset[data-required], input, select, textarea')) {
      const message = problemWith(question);
      if (message) return { question, message };
    }
    return null;
  }

  // Put the message beside its question, move there, and connect the two for screen readers.
  function showError({ question, message }) {
    const child = question.closest('.form-child');
    const words = child ? `Child ${Number(child.dataset.child) + 1}: ${message}` : message;

    const note = document.createElement('p');
    note.id = 'form-error';
    note.className = 'form-alert';
    note.setAttribute('role', 'alert');
    note.textContent = words;

    // Leaving the current field first lets its last "change" event happen before the message appears.
    if (document.activeElement) document.activeElement.blur();

    const isGroup = question.matches('fieldset');
    const input = isGroup ? question.querySelector('input') : question;
    const choice = input.closest('.form-choice');
    // Above a set of choices; below a single box.
    if (isGroup || input.type === 'radio') choice.before(note);
    else (choice || input).after(note);

    const describedBy = [input.getAttribute('aria-describedby'), note.id].filter(Boolean);
    input.setAttribute('aria-describedby', describedBy.join(' '));
    input.setAttribute('aria-invalid', 'true');
    input.focus({ preventScroll: true });
    note.scrollIntoView({ block: 'center' });
    say(MASCOT_ERRORS[words] || words);
  }

  function clearError() {
    const note = find('#form-error');
    if (note) note.remove();
    findAll('[aria-invalid]').forEach((input) => {
      input.removeAttribute('aria-invalid');
      const others = input.getAttribute('aria-describedby').split(' ').filter((id) => id !== 'form-error');
      if (others.length) input.setAttribute('aria-describedby', others.join(' '));
      else input.removeAttribute('aria-describedby');
    });
  }


  /* 4. Review ----------------------------------------------------------------
     Show the answers back, rather than asking families to type them twice. */

  // One answer in words. Tick boxes and buttons answer with the words beside them.
  function answerTo(input, sameName) {
    if (input.type === 'checkbox' && sameName.length === 1 && !input.closest('[data-group]')) {
      return input.checked ? 'Yes' : 'No';
    }
    if (input.type === 'radio' || input.type === 'checkbox') {
      return sameName.filter((box) => box.checked).map((box) => wordsOf(box.closest('.form-choice'))).join(', ');
    }
    if (input.tagName === 'SELECT') return input.value ? wordsOf(input.selectedOptions[0]) : '';
    return input.value.trim();
  }

  function questionFor(input, sameName) {
    if (input.type === 'checkbox' && sameName.length === 1) return wordsOf(input.closest('.form-choice'));
    if (input.type === 'radio' || input.type === 'checkbox') {
      return wordsOf(input.closest('fieldset').querySelector('legend'));
    }
    return wordsOf(find(`label[for="${input.id}"]`));
  }

  function listAnswers() {
    const list = review.querySelector('#form-review');
    list.textContent = '';
    const listed = new Set();

    findAll('input, select, textarea').filter(isOn).forEach((input) => {
      if (listed.has(input.name)) return;
      listed.add(input.name);

      const sameName = findAll(`[name="${input.name}"]`).filter(isOn);
      const answer = answerTo(input, sameName);
      if (!answer) return;

      let question = questionFor(input, sameName);
      const child = input.closest('.form-child');
      if (child) question = `Child ${Number(child.dataset.child) + 1} — ${question.replace(/^Child /, '')}`;

      // textContent shows what was typed as plain words, never as HTML.
      const row = document.createElement('div');
      row.className = 'form-summary';
      const heading = document.createElement('strong');
      heading.textContent = question;
      const value = document.createElement('span');
      value.textContent = answer;
      row.append(heading, value);
      list.append(row);
    });
  }

  // The class interest forms thank you by name and list the times you chose.
  function summariseClassTimes() {
    review.querySelector('#form-thanks').textContent = `Thanks, ${find('#parent-first').value.trim()}!`;
    review.querySelector('#form-thanks-child').textContent =
      `Here are the class times you selected for ${find('#child-first').value.trim()}:`;
    const list = review.querySelector('#form-selected-times');
    list.textContent = '';
    findAll('[data-group="class-preferences"] input:checked').forEach((box) => {
      const item = document.createElement('li');
      // "Another day or time" is replaced by the time that was typed.
      item.textContent = box.dataset.answerFrom
        ? find(`#${box.dataset.answerFrom}`).value.trim()
        : wordsOf(box.closest('.form-choice'));
      list.append(item);
    });
  }

  function showReview() {
    listAnswers();
    if (isClassInterest) summariseClassTimes();
    else if (!isEnrolment) {
      review.querySelector('#form-simple-thanks').textContent = `Thanks, ${find('#your-first').value.trim()}!`;
    }
    if (requiredHint) requiredHint.hidden = true;
    if (title && !isEnrolment) title.textContent = 'Review your details';
    form.hidden = true;
    review.hidden = false;
    review.focus();
    say(thanksComment());
  }

  function showForm() {
    review.hidden = true;
    form.hidden = false;
    if (requiredHint) requiredHint.hidden = false;
    if (title) title.textContent = originalTitle;
    find('input, select, textarea').focus();
    say(comment());
  }


  /* 5. The mascot ------------------------------------------------------------
     Holler mascots respond to form state. One artwork, one paper note and one
     small job: choose a sentence that suits what has been filled in. The first
     rule that matches wins. Nothing is stored, tracked or sent. */
  const MASCOT_ERRORS = {
    'Please give a different person as your secondary contact.': 'Oops! We need two different people as contacts.',
    'The secondary contact needs their own mobile number.': 'Oops! Each contact needs their own mobile number.',
    'The secondary contact needs a different email address.': 'Oops! We need a different email address for each contact.',
    'Please choose at least one camp day.': 'Ooh, which day are you coming? Choose at least one camp day.'
  };

  function say(sentence) {
    if (speech) speech.textContent = sentence;
  }

  const shortName = (name) => name.trim().replace(/\s+/g, ' ').slice(0, 24);
  // The answer to a question, or '' if this form doesn't ask it.
  const typed = (selector) => (find(selector) ? find(selector).value.trim() : '');
  const hasEmail = () => Boolean(typed('#email')) && find('#email').validity.valid;
  const isTicked = (selector) => Boolean(find(`${selector}:checked`));

  // "Ada", "Ada and Grace", "Ada, Grace and Alan".
  function joinNames(names) {
    if (names.length === 1) return names[0];
    return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
  }

  function comment() {
    if (isEnrolment) return enrolmentComment();
    if (kind === 'adult') return adultComment();
    if (kind === 'contact') return contactComment();
    return classInterestComment();
  }

  function thanksComment() {
    const name = shortName(typed('#parent-first, #your-first'));
    if (!name) return 'Looking good from here!';
    if (kind === 'adult') return `Thanks, ${name}! Here’s to making things.`;
    if (isClassInterest) return `Thanks, ${name}! We like making room for new makers.`;
    return `Thanks, ${name}! Looking good from here.`;
  }

  function enrolmentComment() {
    const names = findAll('.form-child input[name$="-first"]').map((input) => shortName(input.value)).filter(Boolean);
    const family = find('input[name="family-type"]:checked');
    const returning = Boolean(family) && family.value === 'returning';

    if (names.length) {
      const everyone = joinNames(names);
      const parent = shortName(typed('#parent-first'));
      const email = find('#parent-email');
      const emailReady = isOn(email) && Boolean(email.value.trim()) && email.validity.valid;

      if (names.length < childList.children.length) return `${everyone}! Who else is joining?`;
      if (parent && isTicked('#terms-consent')) return `Ready to review, ${parent}! Give everything a final look.`;
      if (parent && typed('#parent-phone') && (!isOn(email) || emailReady)) {
        return `Nearly there, ${parent}! Check the permissions and details.`;
      }
      if (parent && emailReady) return `Thanks, ${parent}! A mobile number next.`;
      if (parent) {
        return `Looking good, ${parent}! ${everyone}${names.length === 1 ? ' is' : ' are'} ready for some making.`;
      }
      if (returning) return `${names.length === 1 ? 'It’s ' : ''}${everyone}! Yay, welcome back to the Lab.`;
      if (names.length === 1) return `It’s ${everyone}! Yay, a new maker to meet.`;
      return `${everyone}! ${names.length === 2 ? 'Double yay, two' : 'Triple yay, three'} new makers to meet.`;
    }

    const days = findAll('input[name="camp-days"]:checked').length;
    if (!family) return 'Hello! Have we met before?';
    if (days || typed('#class-time')) return `${days > 1 ? 'Good choices!' : 'Good choice!'} Who’s coming to make things?`;
    if (returning) return kind === 'camps' ? 'Welcome back! Which days are you coming?' : 'Welcome back! Which class suits you?';
    return kind === 'camps' ? 'Lovely to meet you! Which days suit?' : 'Lovely to meet you! Which class suits?';
  }

  function adultComment() {
    const name = shortName(typed('#your-first'));
    const interest = typed('#adult-interest');
    const experience = typed('#maker-experience');
    const detailsReady = name && typed('#your-last') && hasEmail();

    if (detailsReady && interest && typed('#project')) {
      if (isTicked('#newsletter-opt-in')) return `More news from the Lab? Excellent, ${name}!`;
      if (typed('#referral')) return `Thanks for telling us how you found us, ${name}!`;
      if (typed('#timing')) return `Looking good, ${name}! Almost there.`;
      return 'Ooh, something to explore! Just a few optional details to go.';
    }
    if (detailsReady && interest) {
      if (experience === 'new') return 'New to this? Excellent. What are you curious about?';
      if (experience) return `Let’s put that experience to work, ${name}! What interests you?`;
      return `Now for the fun bit, ${name}! What would you like to make or explore?`;
    }
    if (name) return `Hello ${name}! Lovely to meet you.`;
    if (interest === 'mentoring') return 'Your own project? Ooh, what shall we make?';
    if (interest === 'groups') return 'Making discoveries together? Count us in!';
    if (interest === 'both') return 'A bit of both? Excellent choice!';
    return 'Mentoring, workshops or a bit of both?';
  }

  function contactComment() {
    const name = shortName(typed('#your-first'));
    if (!name) return 'Hello! Who are we chatting with?';
    if (typed('#message')) return `Thanks, ${name}! Looking good from here.`;
    if (typed('#phone')) return `What’s on your mind, ${name}? We’re listening.`;
    return `Hi ${name}! Lovely to meet you.`;
  }

  function classInterestComment() {
    const parent = shortName(typed('#parent-first'));
    const child = shortName(typed('#child-first'));
    const codedBefore = find('input[name="prior-coding"]:checked');
    const times = findAll('[data-group="class-preferences"] input:checked:not(:disabled)');

    if (parent && typed('#phone') && hasEmail()) {
      if (isTicked('#newsletter-opt-in')) return `More news from the Lab? Excellent, ${parent}!`;
      if (typed('#referral')) return `Thanks for telling us how you found us, ${parent}!`;
      return `Almost done, ${parent}! Just a couple of optional questions.`;
    }
    if (parent && hasEmail()) return `Nearly there, ${parent}! Just your mobile number.`;
    if (parent) return `Thanks, ${parent}! A couple more details and you’re done.`;

    if (child) {
      if (codedBefore && codedBefore.value === 'yes' && !typed('#coding-note')) {
        return `Ooh, ${child} has coded before! Tell us what they’ve tried.`;
      }
      if (codedBefore) return `${child} has ideas to explore. We’ll find a good place to start.`;
      if (typed('#child-year')) return `A little about ${child}’s coding experience next.`;
      return `Ooh, ${child} might be joining us!`;
    }

    if (typed('#likely')) return 'Good to know! Who’s coming to make things?';
    if (times.length > 1) return 'A few possibilities! That helps us plan new groups.';
    if (times.length === 1) {
      const chosen = wordsOf(times[0].closest('.form-choice'));
      if (chosen.includes('Tuesday')) return 'Tuesday could be interesting. A new group, perhaps?';
      if (chosen.includes('Friday')) return 'Friday making? Good to know.';
      if (chosen.includes('Waiting list')) return 'That group is full. We’ll keep your interest in mind.';
      return 'Another time? Tell us what would work.';
    }
    return 'Which class times could work for you?';
  }


  /* Listen, then get ready. */
  // After any answer: tidy away an old error and let the mascot respond.
  // We never flag a question before someone asks to review.
  function afterAnswer() {
    updateQuestions();
    clearError();
    say(comment());
  }

  form.addEventListener('input', afterAnswer);
  form.addEventListener('change', afterAnswer);
  form.addEventListener('submit', (event) => {
    event.preventDefault(); // Stay on this page: nothing is sent.
    updateQuestions();
    clearError();
    const problem = firstProblem();
    if (problem) showError(problem);
    else showReview();
  });
  review.querySelector('#form-start-again').addEventListener('click', showForm);
  // Browsers sometimes restore answers when you come back to a page.
  window.addEventListener('pageshow', () => {
    updateQuestions();
    say(form.hidden ? thanksComment() : comment());
  });

  addBirthYears(form);
  if (isEnrolment) {
    addChild();
    find('#form-add-child').addEventListener('click', () => {
      addChild();
      afterAnswer();
    });
    find('#form-remove-child').addEventListener('click', () => {
      removeLastChild();
      afterAnswer();
    });
  }
  updateQuestions();
  say(comment());
  form.hidden = false;
})();
