// Populates every category with its own quiz containing (at least) 20 questions.
// Idempotent: re-running this will not duplicate quizzes or questions - it checks
// by title/text before inserting, and tops up existing quizzes (e.g. the original
// seed.js "JavaScript Fundamentals") with additional questions instead of duplicating it.
require('dotenv').config();
const { Pool } = require('pg');

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

// mcq(text, options[4], correctIndex, explanation, negativeMarks?)
// negativeMarks defaults to 0.25 (a quarter mark deducted per wrong answer) - admins
// can still override this per-question later from the admin question editor.
function mcq(text, options, correctIndex, explanation, negativeMarks = 0.25) {
  return { text, options, correctIndex, explanation, negativeMarks, type: 'SINGLE' };
}

// codeQ() is just mcq() with a clearer name for "predict the output / find the bug"
// style questions, so they're easy to spot in the lists below.
function codeQ(text, options, correctIndex, explanation, negativeMarks = 0.25) {
  return mcq(text, options, correctIndex, explanation, negativeMarks);
}

// multiMcq(text, options[], correctIndices[], explanation, negativeMarks?)
// For "select all that apply" questions - correctIndices is an array of the
// indices (0-based) that should be checked. A slightly higher default negative
// mark (0.5) reflects that guessing on multi-select questions is easier to game.
function multiMcq(text, options, correctIndices, explanation, negativeMarks = 0.5) {
  return { text, options, correctIndices, explanation, negativeMarks, type: 'MULTIPLE' };
}

const TOPICS = {
  HTML: {
    quizTitle: 'HTML Fundamentals',
    difficulty: 'BEGINNER',
    duration: 20,
    questions: [
      mcq('What does HTML stand for?', ['Hyper Text Markup Language', 'High Text Machine Language', 'Hyper Tool Multi Language', 'Home Tool Markup Language'], 0, 'HTML stands for Hyper Text Markup Language.'),
      mcq('Which tag is used to define an unordered list?', ['<ol>', '<ul>', '<li>', '<list>'], 1, '<ul> creates a bulleted, unordered list.'),
      mcq('Which attribute specifies alternate text for an image?', ['title', 'src', 'alt', 'longdesc'], 2, 'The alt attribute provides alternate text, important for accessibility.'),
      mcq('Which tag creates a hyperlink?', ['<link>', '<a>', '<href>', '<nav>'], 1, 'The <a> (anchor) tag creates hyperlinks.'),
      mcq('What is the correct HTML element for the largest heading?', ['<heading>', '<h6>', '<h1>', '<head>'], 2, '<h1> is the largest of the six heading levels.'),
      mcq('Which doctype declaration is used for HTML5?', ['<!DOCTYPE HTML5>', '<!DOCTYPE html>', '<!DOCTYPE HTML PUBLIC>', '<html5>'], 1, 'HTML5 uses the simple <!DOCTYPE html> declaration.'),
      mcq('Which tag is used to insert a line break?', ['<break>', '<lb>', '<br>', '<newline>'], 2, '<br> inserts a single line break.'),
      mcq('Which CSS property/attribute adds a background color inline in HTML?', ['style="background-color:yellow;"', 'bgcolor="css"', 'color="background"', 'background:yellow;'], 0, 'Inline styles use the style attribute with CSS properties.'),
      mcq('Which tag defines a table row?', ['<td>', '<tr>', '<th>', '<row>'], 1, '<tr> defines a row inside a table.'),
      mcq('Which input type creates a checkbox?', ['type="check"', 'type="checkbox"', 'type="box"', 'type="tick"'], 1, 'type="checkbox" renders a checkbox input.'),
      mcq('Which tag is used to embed JavaScript in an HTML page?', ['<js>', '<script>', '<javascript>', '<code>'], 1, '<script> embeds or references JavaScript.'),
      mcq('What does the <head> tag mainly contain?', ['Visible page content', 'Metadata, title, and links', 'Only images', 'Table data'], 1, '<head> holds metadata, the page title, and resource links - not visible content.'),
      mcq('Which attribute makes an input field mandatory before form submission?', ['required', 'mandatory', 'validate', 'needed'], 0, 'The required attribute enforces that a field must be filled in.'),
      mcq('Which HTML5 element semantically represents the main content of a document?', ['<content>', '<section>', '<main>', '<body>'], 2, '<main> marks the dominant content unique to the document.'),
      mcq('Which tag defines a header cell in a table?', ['<td>', '<tr>', '<th>', '<head>'], 2, '<th> defines a header cell, typically bold and centered.'),
      mcq('Which HTML5 element is used to draw graphics via JavaScript?', ['<svg>', '<canvas>', '<draw>', '<graphic>'], 1, '<canvas> provides a drawable region controlled via JavaScript.'),
      mcq('Which attribute on an <a> tag specifies the link destination?', ['src', 'href', 'link', 'to'], 1, 'href specifies the URL the link points to.'),
      mcq('Which meta tag makes a page responsive on mobile devices?', ['<meta charset="utf-8">', '<meta name="viewport" content="width=device-width, initial-scale=1.0">', '<meta name="robots" content="index">', '<meta http-equiv="refresh">'], 1, 'The viewport meta tag controls layout on mobile browsers.'),
      multiMcq(
        'Which of the following are valid HTML5 semantic elements? (select all that apply)',
        ['<header>', '<div>', '<footer>', '<span>', '<article>'],
        [0, 2, 4],
        '<header>, <footer>, and <article> are semantic HTML5 elements. <div> and <span> are generic, non-semantic containers.'
      ),
      multiMcq(
        'Which of these are valid values for the HTML <input> type attribute? (select all that apply)',
        ['email', 'text', 'paragraph', 'number', 'heading'],
        [0, 1, 3],
        'email, text, and number are all valid input types. "paragraph" and "heading" are not - those are separate HTML tags (<p>, <h1>-<h6>), not input types.'
      ),
    ],
  },
  CSS: {
    quizTitle: 'CSS Fundamentals',
    difficulty: 'BEGINNER',
    duration: 20,
    questions: [
      mcq('What does CSS stand for?', ['Cascading Style Sheets', 'Creative Style System', 'Computer Style Sheets', 'Colorful Style Sheets'], 0, 'CSS stands for Cascading Style Sheets.'),
      mcq('Which property changes text color?', ['font-color', 'text-color', 'color', 'foreground'], 2, 'The color property sets text color.'),
      mcq('Which selector targets an element with id="header"?', ['.header', '#header', '*header', 'header{}'], 1, 'The # symbol selects elements by id.'),
      mcq('Which property changes the font of an element?', ['font-style', 'font-family', 'text-font', 'font-type'], 1, 'font-family specifies the typeface.'),
      mcq('How do you select all <p> elements in CSS?', ['p', '.p', '#p', 'all(p)'], 0, 'A bare tag name selects all elements of that type.'),
      mcq('Which property controls space outside an element\'s border?', ['padding', 'margin', 'border-spacing', 'outline'], 1, 'Margin is the space outside the border, between elements.'),
      mcq('What is the default value of the CSS position property?', ['relative', 'fixed', 'static', 'absolute'], 2, 'static is the default positioning - elements flow normally.'),
      mcq('Which display value makes an element behave like a block but sit inline with others?', ['inline', 'block', 'inline-block', 'flex'], 2, 'inline-block combines inline flow with block-level sizing.'),
      mcq('Which property makes text bold?', ['font-style', 'font-weight', 'text-weight', 'bold'], 1, 'font-weight controls boldness (e.g. bold, 700).'),
      mcq('What does flex-direction: column do in a flex container?', ['Stacks items horizontally', 'Stacks items vertically', 'Reverses item order', 'Wraps items to new lines'], 1, 'column stacks flex items top-to-bottom.'),
      mcq('Which CSS unit is relative to the root element\'s font size?', ['em', 'rem', 'vh', 'px'], 1, 'rem is relative to the root (html) element\'s font-size.'),
      mcq('Which property adds rounded corners to an element?', ['corner-radius', 'border-radius', 'round-corner', 'radius'], 1, 'border-radius rounds the corners of an element\'s box.'),
      mcq('What does the z-index property control?', ['Element width', 'Stacking order of overlapping elements', 'Font size scaling', 'Element opacity'], 1, 'z-index determines which overlapping element appears on top.'),
      mcq('Which pseudo-class applies styles when the mouse is over an element?', [':active', ':focus', ':hover', ':visited'], 2, ':hover applies while the pointer is over the element.'),
      mcq('What does box-sizing: border-box do?', ['Adds a border automatically', 'Includes padding and border within the set width/height', 'Removes all borders', 'Hides overflow content'], 1, 'border-box makes width/height include padding and border.'),
      mcq('Which property hides an element while still reserving its layout space?', ['display: none', 'visibility: hidden', 'opacity: none', 'hidden: true'], 1, 'visibility: hidden hides the element but keeps its space in the layout.'),
      mcq('Which CSS feature is commonly used to apply styles at specific screen widths?', ['@import', '@media queries', '@supports', '@keyframes'], 1, 'Media queries apply styles conditionally based on viewport size.'),
      mcq('Which property makes overflowing content scrollable?', ['overflow: auto', 'scroll: true', 'clip: scroll', 'display: scroll'], 0, 'overflow: auto (or scroll) adds scrollbars when content overflows.'),
      multiMcq(
        'Which of these are valid CSS units? (select all that apply)',
        ['px', 'rem', 'dpx', 'vh', 'emm'],
        [0, 1, 3],
        'px, rem, and vh are all valid CSS units. "dpx" and "emm" are not real CSS units.'
      ),
      multiMcq(
        'Which properties affect the size of the invisible box around an element in the CSS box model? (select all that apply)',
        ['padding', 'border', 'color', 'margin', 'font-family'],
        [0, 1, 3],
        'The box model is made up of content, padding, border, and margin. color and font-family affect appearance/text, not the box size.'
      ),
    ],
  },
  JavaScript: {
    quizTitle: 'JavaScript Fundamentals',
    difficulty: 'INTERMEDIATE',
    duration: 20,
    questions: [
      mcq('Which array method adds an element to the end of an array?', ['push()', 'pop()', 'shift()', 'unshift()'], 0, 'push() adds one or more elements to the end of an array.'),
      mcq('What does the === operator check?', ['Only value equality', 'Only type equality', 'Both value and type equality', 'Reference equality only'], 2, '=== checks strict equality: both value and type must match.'),
      mcq('Which keyword declares a function?', ['func', 'function', 'def', 'method'], 1, 'The function keyword declares a function.'),
      mcq('What is the result of typeof null in JavaScript?', ['"null"', '"undefined"', '"object"', '"number"'], 2, 'typeof null returns "object" - a long-standing quirk of JavaScript.'),
      mcq('Which method converts a JavaScript object into a JSON string?', ['JSON.parse()', 'JSON.stringify()', 'Object.toJSON()', 'JSON.toString()'], 1, 'JSON.stringify() serializes an object into a JSON-formatted string.'),
      mcq('Which array method creates a new array by transforming every element?', ['forEach()', 'filter()', 'map()', 'reduce()'], 2, 'map() returns a new array with the results of calling a function on each element.'),
      mcq('Which keyword creates a block-scoped variable that can be reassigned?', ['const', 'var', 'let', 'static'], 2, 'let creates a block-scoped, reassignable variable.'),
      mcq('Which array method removes the last element from an array?', ['pop()', 'push()', 'shift()', 'splice(0,1)'], 0, 'pop() removes and returns the last element of an array.'),
      mcq('What best describes a closure in JavaScript?', ['A syntax error', 'A function that remembers variables from its outer scope', 'A loop that never ends', 'A type of array'], 1, 'A closure is a function bundled with references to its surrounding lexical scope.'),
      mcq('When a regular function is called as obj.method(), what does "this" refer to?', ['The global object always', 'undefined always', 'The object the method was called on', 'The function itself'], 2, 'In a method call, "this" refers to the object before the dot.'),
      mcq('Which array method returns a new array containing only elements that pass a test?', ['map()', 'filter()', 'find()', 'some()'], 1, 'filter() builds a new array of elements that satisfy the given condition.'),
      mcq('What does the async keyword do to a function?', ['Makes it run synchronously', 'Marks it as asynchronous, making it return a Promise', 'Disables error handling', 'Converts it to an arrow function'], 1, 'async functions always return a Promise and allow use of await inside them.'),
      multiMcq(
        'Which of the following are valid ways to declare a variable in JavaScript? (select all that apply)',
        ['let x;', 'const x;', 'var x;', 'variable x;'],
        [0, 2],
        'let and var are valid declaration keywords. const requires an initializer (const x; alone is a syntax error), and "variable" is not a JavaScript keyword.'
      ),
      multiMcq(
        'Which of these array methods return a NEW array rather than modifying the original in place? (select all that apply)',
        ['map()', 'push()', 'filter()', 'sort()', 'slice()'],
        [0, 2, 4],
        'map(), filter(), and slice() all return new arrays. push() and sort() mutate the original array in place.'
      ),
      codeQ(
        'What does the following code print to the console?\n\nfunction add(a, b) {\n  return a + b;\n}\nconsole.log(add(2, "3"));',
        ['5', '"23"', 'NaN', 'TypeError'],
        1,
        'The + operator coerces the number 2 to a string when the other operand is a string, so it concatenates: "2" + "3" = "23".'
      ),
      codeQ(
        'What is logged after this code runs?\n\nlet arr = [1, 2, 3];\narr.push(4);\narr.shift();\nconsole.log(arr);',
        ['[1, 2, 3, 4]', '[2, 3, 4]', '[1, 2, 3]', '[4, 1, 2, 3]'],
        1,
        'push(4) adds 4 to the end, giving [1,2,3,4]; shift() then removes the first element (1), leaving [2,3,4].'
      ),
      codeQ(
        'What will this code output?\n\nfor (var i = 0; i < 3; i++) {\n  setTimeout(() => console.log(i), 0);\n}',
        ['0 1 2', '3 3 3', '0 0 0', '2 1 0'],
        1,
        'var is function-scoped, so all three callbacks share the same i, which is 3 by the time the callbacks run.'
      ),
    ],
  },
  React: {
    quizTitle: 'React Fundamentals',
    difficulty: 'INTERMEDIATE',
    duration: 25,
    questions: [
      mcq('What is JSX?', ['A CSS preprocessor', 'A syntax extension that lets you write HTML-like code in JavaScript', 'A database query language', 'A testing framework'], 1, 'JSX lets you write markup directly within JavaScript, compiled into React.createElement calls.'),
      mcq('Which hook is used to manage state in a functional component?', ['useEffect', 'useState', 'useContext', 'useRef'], 1, 'useState returns a state value and a setter function.'),
      mcq('Which hook runs side effects after a component renders?', ['useMemo', 'useState', 'useEffect', 'useCallback'], 2, 'useEffect runs side effects (data fetching, subscriptions) after render.'),
      mcq('How is data typically passed from a parent to a child component?', ['State', 'Props', 'Context only', 'Redux only'], 1, 'Props are the standard way to pass data down to child components.'),
      mcq('Which method mounts a React app into the DOM (React 18+)?', ['ReactDOM.render()', 'ReactDOM.createRoot(...).render()', 'React.mount()', 'App.render()'], 1, 'React 18 introduced createRoot() as the new entry point for rendering.'),
      mcq('Why is the "key" prop important when rendering lists?', ['It styles list items', 'It helps React identify which items changed, were added, or removed', 'It sorts the list automatically', 'It is required only for tables'], 1, 'Keys give list items a stable identity across re-renders.'),
      mcq('Which hook lets a component read a value from React Context?', ['useReducer', 'useContext', 'useState', 'useMemo'], 1, 'useContext subscribes a component to a Context value.'),
      mcq('What is a controlled component?', ['A component that cannot re-render', 'A form element whose value is driven by React state', 'A component rendered only once', 'A class component only'], 1, 'In a controlled component, the input\'s value is set and updated via React state.'),
      mcq('What is the virtual DOM?', ['A real browser API', 'An in-memory representation of the UI used to compute efficient updates', 'A CSS rendering engine', 'A type of database'], 1, 'React diffs the virtual DOM to minimize actual DOM updates.'),
      mcq('How do you run cleanup logic for a useEffect?', ['Call useEffect twice', 'Return a function from inside the effect', 'Use componentWillUnmount', 'Use a separate useCleanup hook'], 1, 'The function returned from useEffect runs as cleanup before the next effect or on unmount.'),
      mcq('What does useRef return?', ['A new state variable', 'A mutable object that persists across renders without causing re-renders', 'A memoized function', 'A context provider'], 1, 'useRef returns a stable, mutable ref object that persists between renders.'),
      mcq('How can you conditionally render JSX?', ['Only with if/else outside JSX', 'Using ternary operators or && inside JSX', 'It is not possible', 'Only with switch statements'], 1, 'Ternaries and && are common patterns for conditional rendering inline.'),
      mcq('What is "prop drilling"?', ['Optimizing props for performance', 'Passing props through several nested components to reach a deeply nested one', 'A React error', 'Validating prop types'], 1, 'Prop drilling happens when props must pass through many intermediate components.'),
      mcq('What is the purpose of React.Fragment?', ['To add a wrapper <div>', 'To group children without adding an extra DOM node', 'To style children', 'To lazy-load children'], 1, 'Fragments group elements without introducing extra nodes in the DOM.'),
      mcq('What does "lifting state up" mean in React?', ['Moving state into a Redux store', 'Moving shared state to the closest common ancestor component', 'Deleting unused state', 'Using useRef instead of useState'], 1, 'Lifting state up centralizes shared state in a common parent so sibling components can access it via props.'),
      multiMcq(
        'Which of the following are valid React hooks? (select all that apply)',
        ['useState', 'useEffect', 'useRoute', 'useContext', 'useDOM'],
        [0, 1, 3],
        'useState, useEffect, and useContext are all real built-in hooks. useRoute and useDOM are not part of React.'
      ),
      multiMcq(
        'Which of these will cause a functional component to re-render? (select all that apply)',
        ['A state update via useState\'s setter', 'A change in props passed to it', 'Its parent re-rendering', 'Adding a code comment inside it'],
        [0, 1, 2],
        'State changes, prop changes, and parent re-renders all trigger re-renders. Comments have no effect on runtime behavior.'
      ),
      codeQ(
        'What will this component log on its first render?\n\nfunction Counter() {\n  const [count, setCount] = useState(0);\n  console.log(count);\n  return <button onClick={() => setCount(count + 1)}>{count}</button>;\n}',
        ['undefined', '0', '1', 'null'],
        1,
        'useState(0) initializes count to 0, so the first render logs 0 before any click happens.'
      ),
      codeQ(
        'What is wrong with this useEffect call?\n\nuseEffect(() => {\n  fetchUser(userId).then(setUser);\n});',
        ['Nothing - this is correct', 'It is missing a dependency array, so it re-runs after every render', 'useEffect cannot call async functions', 'setUser cannot be called inside useEffect'],
        1,
        'Without a dependency array, the effect runs after every render, potentially causing an infinite fetch loop.'
      ),
      codeQ(
        'Given this list render, what warning will React show?\n\n{items.map(item => <li>{item.name}</li>)}',
        ['No warning - this is fine', 'A warning about a missing unique "key" prop', 'A warning about invalid HTML nesting', 'A warning about missing PropTypes'],
        1,
        'React needs a stable "key" prop on list items to efficiently track changes; omitting it triggers a console warning.'
      ),
    ],
  },
  'Node.js': {
    quizTitle: 'Node.js Fundamentals',
    difficulty: 'INTERMEDIATE',
    duration: 25,
    questions: [
      mcq('What is Node.js?', ['A frontend framework', 'A JavaScript runtime built on Chrome\'s V8 engine', 'A CSS preprocessor', 'A database system'], 1, 'Node.js lets JavaScript run outside the browser, built on the V8 engine.'),
      mcq('Which built-in module is used to create a basic web server?', ['fs', 'http', 'path', 'os'], 1, 'The http module provides the tools to create HTTP servers and clients.'),
      mcq('What is npm?', ['Node Program Manager', 'Node Package Manager', 'New Project Module', 'Node Process Monitor'], 1, 'npm (Node Package Manager) manages JavaScript packages and dependencies.'),
      mcq('Which method starts an Express server listening on a port?', ['app.start()', 'app.listen()', 'app.run()', 'app.serve()'], 1, 'app.listen(port) starts the server on the given port.'),
      mcq('Which command initializes a new Node.js project with a package.json?', ['npm start', 'npm init', 'npm build', 'node create'], 1, 'npm init creates a new package.json interactively (or with -y, using defaults).'),
      mcq('What is the purpose of package.json?', ['Stores compiled code', 'Stores project metadata, scripts, and dependencies', 'Stores environment variables only', 'Stores database schemas'], 1, 'package.json describes a project\'s metadata, scripts, and dependency versions.'),
      mcq('Which syntax exports a module using CommonJS?', ['export default', 'module.exports', 'export const', 'import/export'], 1, 'CommonJS (Node\'s default module system) uses module.exports.'),
      mcq('Which fs method reads a file without blocking the event loop?', ['fs.readFileSync()', 'fs.readFile()', 'fs.read()', 'fs.open()'], 1, 'fs.readFile() is asynchronous and takes a callback (or can be used with promises).'),
      mcq('What is middleware in an Express.js application?', ['A database connector', 'Functions that process a request before it reaches the route handler', 'A templating engine', 'A CSS framework'], 1, 'Middleware functions run in sequence to process requests/responses before the final handler.'),
      mcq('What is the event loop in Node.js?', ['A UI rendering cycle', 'The mechanism that handles asynchronous callbacks and non-blocking I/O', 'A type of for-loop', 'A database polling mechanism'], 1, 'The event loop lets Node.js perform non-blocking I/O despite being single-threaded.'),
      mcq('What does the require() function do?', ['Deletes a module', 'Imports a module (CommonJS)', 'Compiles TypeScript', 'Starts the server'], 1, 'require() loads and returns the exports of another module.'),
      mcq('Why are environment variables commonly used in Node apps?', ['To speed up the event loop', 'To store configuration (like secrets and URLs) outside the codebase', 'To define CSS variables', 'To cache HTTP responses'], 1, 'Env variables keep sensitive/environment-specific config out of source code.'),
      mcq('Which built-in module helps work with file and directory paths?', ['path', 'url', 'fs', 'os'], 0, 'The path module provides utilities for handling file paths across platforms.'),
      mcq('What is a callback function?', ['A function that calls itself recursively', 'A function passed as an argument to be executed later', 'A syntax error handler', 'A CSS animation function'], 1, 'Callbacks are functions passed into other functions to run once some operation completes.'),
      mcq('What does CORS stand for?', ['Cross-Origin Resource Sharing', 'Central Origin Request Server', 'Client Origin Response System', 'Cross-Object Request Signature'], 0, 'CORS is a browser security mechanism controlling which origins can access a resource.'),
      multiMcq(
        'Which of the following are valid HTTP status code categories? (select all that apply)',
        ['2xx - Success', '3xx - Redirection', '4xx - Client Error', '6xx - Server Overload', '5xx - Server Error'],
        [0, 1, 2, 4],
        '2xx, 3xx, 4xx, and 5xx are all real HTTP status categories. There is no official "6xx" category.'
      ),
      multiMcq(
        'Which of these are commonly used Express.js middleware/packages? (select all that apply)',
        ['cors', 'helmet', 'morgan', 'flexbox', 'express-validator'],
        [0, 1, 2, 4],
        'cors, helmet, morgan, and express-validator are all real, commonly used Express middleware packages. "flexbox" is a CSS layout model, not a Node package.'
      ),
      codeQ(
        'What does this route handler send back to the client?\n\napp.get("/status", (req, res) => {\n  res.json({ ok: true });\n});',
        ['Nothing - it errors out', 'A JSON response like {"ok": true}', 'An HTML page', 'A redirect'],
        1,
        'res.json() serializes the object and sends it as a JSON response with the correct content-type header.'
      ),
      codeQ(
        'What is the bug in this middleware?\n\napp.use((req, res, next) => {\n  console.log("Request received");\n});',
        ['There is no bug', 'It never calls next(), so the request hangs and never reaches later handlers', 'console.log is not allowed in middleware', 'app.use() requires a path argument'],
        1,
        'Middleware must call next() to pass control along the chain, or explicitly end the response - otherwise the request stalls.'
      ),
      codeQ(
        'What will this script print?\n\nconsole.log("A");\nsetTimeout(() => console.log("B"), 0);\nconsole.log("C");',
        ['A B C', 'A C B', 'B A C', 'C B A'],
        1,
        'setTimeout callbacks run after the current synchronous code finishes, even with a 0ms delay - so A and C log first, then B.'
      ),
    ],
  },
  Python: {
    quizTitle: 'Python Fundamentals',
    difficulty: 'BEGINNER',
    duration: 20,
    questions: [
      mcq('Which keyword is used to define a function in Python?', ['func', 'function', 'def', 'lambda'], 2, 'def is used to define a function in Python.'),
      mcq('What is the result type of 5 / 2 in Python 3?', ['int', 'float', 'string', 'error'], 1, 'The / operator always performs true division, returning a float.'),
      mcq('Which construct is used for exception handling in Python?', ['catch/throw', 'try/except', 'error/rescue', 'guard/else'], 1, 'Python uses try/except blocks to handle exceptions.'),
      mcq('What does len() do?', ['Returns the last element', 'Returns the length of an object', 'Converts to lowercase', 'Rounds a number'], 1, 'len() returns the number of items in an object like a list or string.'),
      mcq('Which list method adds a single item to the end of a list?', ['add()', 'append()', 'insert()', 'extend()'], 1, 'append() adds one item to the end of a list.'),
      mcq('What is a dictionary in Python?', ['An ordered list of numbers', 'A collection of key-value pairs', 'A type of function', 'An immutable string'], 1, 'A dict stores data as key-value pairs.'),
      mcq('Which keyword imports a module in Python?', ['include', 'require', 'import', 'using'], 2, 'The import keyword brings in external modules.'),
      mcq('What does "self" refer to inside a class method?', ['The class itself', 'The instance the method is called on', 'A global variable', 'The parent class'], 1, 'self refers to the specific instance calling the method.'),
      mcq('What is a lambda function?', ['A class constructor', 'An anonymous, single-expression function', 'A loop shorthand', 'A type of exception'], 1, 'lambda creates small anonymous functions in a single expression.'),
      mcq('Which operator performs floor division?', ['/', '//', '%', '**'], 1, '// divides and rounds down to the nearest whole number.'),
      mcq('What is pip used for?', ['Formatting Python code', 'Installing Python packages', 'Running unit tests', 'Compiling Python to bytecode'], 1, 'pip is Python\'s standard package installer.'),
      mcq('Which built-in function converts a string to an integer?', ['str()', 'int()', 'float()', 'chr()'], 1, 'int() converts a compatible value (like a numeric string) to an integer.'),
      mcq('Which keyword defines a class in Python?', ['class', 'struct', 'object', 'type'], 0, 'The class keyword defines a new class.'),
      mcq('What is the purpose of the __init__ method?', ['To delete an object', 'To initialize a newly created object (the constructor)', 'To import modules', 'To define static methods'], 1, '__init__ runs automatically when a new instance of a class is created.'),
      mcq('Which module is commonly used to work with JSON data in Python?', ['csv', 'json', 're', 'os'], 1, 'The json module provides functions to encode/decode JSON data.'),
      multiMcq(
        'Which of the following are valid built-in data types in Python? (select all that apply)',
        ['list', 'dict', 'array', 'tuple', 'struct'],
        [0, 1, 3],
        'list, dict, and tuple are all built-in Python types. "array" requires importing a module (not built-in by default), and "struct" is not a Python data type.'
      ),
      multiMcq(
        'Which of these are valid ways to iterate over a list in Python? (select all that apply)',
        ['for item in my_list:', 'for i in range(len(my_list)):', 'foreach item in my_list:', 'while True: next(my_list)'],
        [0, 1],
        '"for item in my_list" and "for i in range(len(my_list))" are both valid, idiomatic ways to iterate. "foreach" is not Python syntax, and the while/next() example is not valid for lists.'
      ),
      codeQ(
        'What does this code print?\n\ndef add(a, b=5):\n    return a + b\n\nprint(add(3))',
        ['3', '5', '8', 'TypeError'],
        2,
        'b defaults to 5 when not provided, so add(3) computes 3 + 5 = 8.'
      ),
      codeQ(
        'What is the output of this list comprehension?\n\nnums = [1, 2, 3, 4]\nresult = [n * 2 for n in nums if n % 2 == 0]\nprint(result)',
        ['[2, 4, 6, 8]', '[4, 8]', '[2, 4]', '[1, 2, 3, 4]'],
        1,
        'Only even numbers (2 and 4) pass the filter, and each is doubled, giving [4, 8].'
      ),
      codeQ(
        'What happens when this code runs?\n\ntry:\n    x = 10 / 0\nexcept ZeroDivisionError:\n    print("Cannot divide by zero")\nprint("Done")',
        ['A crash with a traceback', '"Cannot divide by zero" then "Done" are both printed', 'Only "Done" is printed', 'Nothing is printed'],
        1,
        'The except block catches the ZeroDivisionError and prints its message, then execution continues normally to print "Done".'
      ),
    ],
  },
  Database: {
    quizTitle: 'Database Fundamentals',
    difficulty: 'INTERMEDIATE',
    duration: 25,
    questions: [
      mcq('What does SQL stand for?', ['Structured Query Language', 'Simple Query Logic', 'Sequential Query Language', 'Standard Query Layout'], 0, 'SQL stands for Structured Query Language.'),
      mcq('Which SQL command retrieves data from a table?', ['GET', 'SELECT', 'FETCH', 'FIND'], 1, 'SELECT retrieves rows and columns from one or more tables.'),
      mcq('Which SQL keyword removes duplicate rows from a result set?', ['UNIQUE', 'DISTINCT', 'ONLY', 'FILTER'], 1, 'DISTINCT removes duplicate rows from query results.'),
      mcq('What is a primary key?', ['Any column with numbers', 'A column (or set of columns) that uniquely identifies each row', 'A column that allows NULLs', 'An index on a text column'], 1, 'A primary key uniquely identifies every row in a table.'),
      mcq('What is a foreign key?', ['A key from another database', 'A column that references a primary key in another table', 'An encrypted column', 'A duplicate primary key'], 1, 'Foreign keys enforce referential integrity between related tables.'),
      mcq('Which SQL command modifies existing rows in a table?', ['UPDATE', 'MODIFY', 'CHANGE', 'ALTER'], 0, 'UPDATE changes the values of existing rows.'),
      mcq('Which SQL command removes rows from a table?', ['REMOVE', 'DELETE', 'DROP', 'CLEAR'], 1, 'DELETE removes rows matching a condition (DROP removes the whole table).'),
      mcq('Which join returns only rows that match in both tables?', ['LEFT JOIN', 'RIGHT JOIN', 'INNER JOIN', 'FULL OUTER JOIN'], 2, 'INNER JOIN returns only rows with matches in both joined tables.'),
      mcq('Which clause groups rows that share a common value?', ['ORDER BY', 'GROUP BY', 'PARTITION BY', 'JOIN BY'], 1, 'GROUP BY groups rows so aggregate functions can be applied per group.'),
      mcq('Which clause filters groups after aggregation?', ['WHERE', 'HAVING', 'GROUP BY', 'FILTER'], 1, 'HAVING filters aggregated groups, unlike WHERE which filters individual rows.'),
      mcq('What is the main goal of database normalization?', ['Increasing redundancy for speed', 'Organizing data to reduce redundancy and improve integrity', 'Encrypting all tables', 'Merging all tables into one'], 1, 'Normalization organizes tables to minimize redundant data and dependency issues.'),
      mcq('Which command creates a new table?', ['NEW TABLE', 'CREATE TABLE', 'MAKE TABLE', 'ADD TABLE'], 1, 'CREATE TABLE defines a new table and its columns.'),
      mcq('What does ACID stand for in database transactions?', ['Atomicity, Consistency, Isolation, Durability', 'Access, Control, Index, Data', 'Aggregate, Compute, Insert, Delete', 'Atomic, Cached, Indexed, Distributed'], 0, 'ACID properties ensure reliable processing of database transactions.'),
      mcq('What is the main purpose of a database index?', ['To encrypt data', 'To speed up data retrieval on indexed columns', 'To enforce foreign keys', 'To back up the database'], 1, 'An index speeds up lookups at the cost of some extra storage and write overhead.'),
      mcq('What is a composite key?', ['A key made of encrypted values', 'A primary key composed of two or more columns', 'A foreign key without constraints', 'A key used only for indexing'], 1, 'A composite key uses multiple columns together to uniquely identify a row.'),
      mcq('Which clause sorts the rows of a result set?', ['SORT BY', 'ORDER BY', 'GROUP BY', 'ARRANGE BY'], 1, 'ORDER BY sorts the final result set by one or more columns.'),
      mcq('What is the purpose of wrapping operations in a database transaction?', ['To make queries run faster', 'To group multiple operations so they succeed or fail as a single atomic unit', 'To automatically create indexes', 'To disable foreign key checks'], 1, 'Transactions ensure a group of operations is all-or-nothing.'),
      mcq('Which command permanently removes an entire table and its data?', ['DELETE TABLE', 'DROP TABLE', 'REMOVE TABLE', 'TRUNCATE ONLY'], 1, 'DROP TABLE deletes the table structure and all its data permanently.'),
      multiMcq(
        'Which of the following are valid types of SQL joins? (select all that apply)',
        ['INNER JOIN', 'LEFT JOIN', 'MIDDLE JOIN', 'RIGHT JOIN', 'FULL OUTER JOIN'],
        [0, 1, 3, 4],
        'INNER, LEFT, RIGHT, and FULL OUTER are all real SQL join types. "MIDDLE JOIN" does not exist.'
      ),
      multiMcq(
        'Which of these SQL clauses are commonly used together in a single SELECT query? (select all that apply)',
        ['WHERE', 'GROUP BY', 'ORDER BY', 'CREATE', 'HAVING'],
        [0, 1, 2, 4],
        'WHERE, GROUP BY, ORDER BY, and HAVING can all appear in a SELECT statement. CREATE is a separate DDL statement, not part of SELECT.'
      ),
    ],
  },
};

const ADVANCED_TOPICS = {
  HTML: {
    quizTitle: 'HTML Advanced',
    difficulty: 'ADVANCED',
    duration: 25,
    questions: [
      mcq('What is the key difference between <script defer> and <script async>?', ['They are identical', 'defer executes after HTML parsing completes and in document order; async executes as soon as it loads, order not guaranteed', 'async blocks parsing, defer does not', 'defer only works with external scripts'], 1, 'defer preserves execution order and waits for parsing; async runs whenever the script is ready, potentially out of order.'),
      mcq('Which attribute disables browser-native form validation on submission?', ['disabled', 'novalidate', 'formnovalidate', 'skipvalidation'], 1, 'The novalidate attribute on a <form> disables the browser\'s built-in validation.'),
      mcq('What does the contenteditable attribute do?', ['Makes an element read-only', 'Makes an element\'s content directly editable by the user', 'Enables CSS editing', 'Adds a text input inside the element'], 1, 'contenteditable="true" lets users edit the element\'s content directly in the browser.'),
      mcq('What is the shadow DOM primarily used for?', ['Improving SEO', 'Encapsulating a component\'s markup and styles from the rest of the page', 'Speeding up image loading', 'Creating print stylesheets'], 1, 'Shadow DOM scopes styles and markup so they don\'t leak into or get affected by the rest of the page.'),
      mcq('Which attribute on a <form> defines how its data should be encoded when submitted?', ['method', 'enctype', 'accept-charset', 'action'], 1, 'enctype specifies the MIME type used to encode form data, e.g. multipart/form-data for file uploads.'),
      mcq('What does aria-live announce to assistive technology?', ['Static page structure', 'Dynamic content changes, such as live updates', 'Only error messages', 'The page title'], 1, 'aria-live tells screen readers to announce changes to that region as they happen.'),
      mcq('Which browser storage API persists data with no expiration until explicitly cleared?', ['sessionStorage', 'localStorage', 'cookies only', 'cache API only'], 1, 'localStorage persists data indefinitely (until cleared), unlike sessionStorage which clears on tab close.'),
      mcq('What is the purpose of the <picture> element?', ['Embedding video', 'Serving different images based on device or viewport conditions', 'Creating image galleries automatically', 'Compressing images'], 1, '<picture> lets the browser choose the best image source based on media conditions.'),
      mcq('What does the download attribute on an <a> tag do?', ['Opens the link in a new tab', 'Prompts the browser to download the linked resource instead of navigating to it', 'Compresses the file before downloading', 'Only works for images'], 1, 'The download attribute triggers a file download rather than navigation.'),
      mcq('Which value of the loading attribute on <img> defers loading offscreen images?', ['eager', 'lazy', 'defer', 'async'], 1, 'loading="lazy" tells the browser to delay loading images until they are near the viewport.'),
      mcq('What is a web component?', ['A React-specific pattern', 'A reusable custom element built with standard browser APIs like Custom Elements and Shadow DOM', 'A CSS framework', 'A type of HTML form'], 1, 'Web components are framework-agnostic reusable elements built on native browser standards.'),
      mcq('What does the integrity attribute on a <script> or <link> tag verify?', ['That the file has no syntax errors', 'That the fetched resource matches an expected cryptographic hash', 'The file size', 'The character encoding'], 1, 'Subresource Integrity (SRI) ensures a fetched file hasn\'t been tampered with, by comparing its hash.'),
      mcq('What is the purpose of the <template> tag?', ['To define a page layout', 'To hold HTML that is not rendered immediately but can be cloned and inserted via JavaScript', 'To create a printable version of a page', 'To define reusable CSS'], 1, 'Content inside <template> is inert until explicitly cloned and inserted into the DOM with JS.'),
      mcq('Which HTML attribute helps prevent clickjacking when set on an <iframe> via HTTP headers?', ['sandbox (combined with X-Frame-Options header)', 'target', 'rel', 'crossorigin'], 0, 'The sandbox attribute restricts iframe capabilities, and the X-Frame-Options header controls whether a page can be framed at all.'),
      mcq('What does the rel="noopener" attribute on a link with target="_blank" protect against?', ['Slow page loads', 'The new page gaining access to the opening window via window.opener', 'Broken links', 'SEO penalties'], 1, 'noopener prevents the newly opened page from accessing and manipulating the originating window.'),
    ],
  },
  CSS: {
    quizTitle: 'CSS Advanced',
    difficulty: 'ADVANCED',
    duration: 25,
    questions: [
      mcq('What does the CSS :is() pseudo-class do?', ['Selects the first matching element only', 'Matches any selector in a comma-separated list, simplifying compound selectors', 'Applies only to pseudo-elements', 'Works only with class selectors'], 1, ':is() lets you group multiple selectors compactly, e.g. :is(header, footer) p.'),
      mcq('What is the main purpose of CSS custom properties (variables)?', ['To replace all CSS classes', 'To define reusable values with -- and access them via var()', 'To write JavaScript inside CSS', 'To minify stylesheets automatically'], 1, 'Custom properties like --main-color allow reusable, dynamically updatable values across a stylesheet.'),
      mcq('Which CSS function lets you perform calculations, mixing units, in a property value?', ['calc()', 'compute()', 'math()', 'eval()'], 0, 'calc() lets you combine different units and perform arithmetic directly in CSS.'),
      mcq('What does the will-change property hint to the browser?', ['Which element to delete next', 'Which properties are expected to change soon, so the browser can optimize rendering', 'The final computed style', 'Which media query to apply'], 1, 'will-change is a performance hint letting the browser prepare optimizations in advance.'),
      mcq('What is the key difference between grid-template-areas and grid-template-columns?', ['They are the same', 'template-areas names regions for placement; template-columns defines the size/number of column tracks', 'template-areas only works with flexbox', 'template-columns is deprecated'], 1, 'template-areas provides a visual layout map by naming regions; template-columns controls the size of tracks.'),
      mcq('What does the clamp() function do in CSS?', ['Rounds a number to the nearest integer', 'Constrains a value between a minimum and maximum, with a preferred value in between', 'Clips overflowing content', 'Limits the number of CSS rules'], 1, 'clamp(min, preferred, max) is commonly used for responsive typography without media queries.'),
      mcq('What is a "stacking context" in CSS?', ['A JavaScript execution context', 'A conceptual layer created by certain properties that groups how z-index comparisons happen', 'A type of CSS animation', 'A browser cache mechanism'], 1, 'Stacking contexts determine how elements are layered relative to siblings, independent of the whole document.'),
      mcq('What does object-fit: cover do to a replaced element like an image?', ['Stretches the image to fill the box, distorting it', 'Scales the image to cover its box while preserving aspect ratio, cropping if needed', 'Adds a border around the image', 'Centers the image without resizing'], 1, 'object-fit: cover fills the box and crops overflow while keeping the aspect ratio intact.'),
      mcq('What is the purpose of CSS cascade layers (@layer)?', ['To add drop shadows', 'To control the priority/order of style rules independent of source order or specificity', 'To create parallax scrolling effects', 'To define animation keyframes'], 1, 'Cascade layers let you explicitly control which groups of styles should win over others.'),
      mcq('What do CSS container queries (@container) allow you to do?', ['Query the browser\'s user agent', 'Apply styles based on the size of a containing element rather than the viewport', 'Query a database', 'Detect network speed'], 1, 'Container queries let components adapt their styles based on their own container\'s size, not just the viewport.'),
      mcq('Which selector targets an element only when it is the sole child of its parent?', [':first-child', ':only-child', ':nth-child(1)', ':last-of-type'], 1, ':only-child matches an element that has no siblings at all.'),
      mcq('What is the difference between em and rem units?', ['They are identical', 'em is relative to the parent element\'s font-size; rem is relative to the root element\'s font-size', 'rem is relative to the viewport', 'em only works on font-size'], 1, 'em compounds based on nested parent font sizes, while rem stays consistent relative to the root.'),
      mcq('Which pseudo-element targets just the first line of a text block?', ['::before', '::first-line', '::first-letter', ':first-child'], 1, '::first-line styles only the first rendered line of text, which can change with the viewport.'),
      mcq('What does setting a non-auto value for the position and z-index properties together typically create?', ['A new stacking context', 'A new grid container', 'A media query breakpoint', 'A CSS variable scope'], 0, 'Combining a positioned element with an explicit z-index creates a new stacking context for its children.'),
    ],
  },
  JavaScript: {
    quizTitle: 'JavaScript Advanced',
    difficulty: 'ADVANCED',
    duration: 25,
    questions: [
      mcq('What happens if one promise passed to Promise.all() rejects?', ['The other promises are cancelled and ignored, and Promise.all immediately rejects with that reason', 'Promise.all waits for all promises regardless', 'Promise.all resolves with partial results', 'It throws a syntax error'], 0, 'Promise.all short-circuits and rejects as soon as any input promise rejects.'),
      mcq('What does the spread operator do when used on an array, e.g. [...arr]?', ['Deletes the array', 'Expands the array\'s elements into individual elements', 'Converts the array to a string', 'Sorts the array'], 1, 'The spread operator unpacks iterable elements, commonly used for copying or merging arrays.'),
      mcq('What is a WeakMap primarily useful for?', ['Storing large amounts of data permanently', 'Storing metadata about objects without preventing them from being garbage collected', 'Faster iteration than a regular Map', 'Storing only string keys'], 1, 'WeakMap keys must be objects and don\'t prevent garbage collection, useful for private/associated data.'),
      mcq('What does "hoisting" mean in JavaScript?', ['Variables are deleted after use', 'Variable and function declarations are conceptually moved to the top of their scope before execution', 'Functions run in reverse order', 'Only let/const are hoisted'], 1, 'Declarations are processed before code execution, though initialization still happens in place.'),
      mcq('What is the key difference between call(), apply(), and bind()?', ['They are interchangeable', 'call/apply invoke a function immediately with different argument syntax; bind returns a new function with "this" permanently set', 'bind executes immediately, call/apply do not', 'Only arrow functions can use them'], 1, 'call takes arguments individually, apply takes an array, and bind returns a new bound function for later use.'),
      mcq('What does a generator function (function*) allow you to do?', ['Run faster than regular functions', 'Pause and resume execution, yielding multiple values over time', 'Automatically parallelize code', 'Skip error handling'], 1, 'Generators use yield to produce a sequence of values, pausing between each one.'),
      mcq('What is event delegation?', ['Removing all event listeners', 'Attaching a single listener to a parent element to handle events from its children via bubbling', 'Delaying event handlers with setTimeout', 'Passing events between browser tabs'], 1, 'Event delegation improves performance and simplifies handling for dynamically added children.'),
      mcq('What does Object.freeze() do to an object?', ['Deletes all its properties', 'Prevents adding, removing, or modifying its properties', 'Converts it to JSON', 'Makes it iterable'], 1, 'Object.freeze() makes an object immutable at the top level (shallow freeze).'),
      mcq('What is the microtask queue used for?', ['Rendering the DOM', 'Running promise callbacks before the next macrotask (like setTimeout) executes', 'Loading images', 'Garbage collection'], 1, 'Microtasks (like .then() callbacks) run before the event loop moves to the next macrotask.'),
      mcq('What does the optional chaining operator (?.) do?', ['Throws if a property is missing', 'Safely accesses nested properties, returning undefined instead of throwing if a reference is null/undefined', 'Only works with arrays', 'Replaces the ternary operator'], 1, 'Optional chaining short-circuits to undefined instead of throwing a TypeError on null/undefined access.'),
      mcq('What is a "pure function"?', ['A function with no arguments', 'A function that always returns the same output for the same input and produces no side effects', 'A function written in strict mode', 'An async function'], 1, 'Pure functions are predictable and side-effect-free, making them easy to test and reason about.'),
      mcq('What does the nullish coalescing operator (??) return?', ['The left value if it is falsy', 'The right-hand value only if the left-hand is null or undefined (not other falsy values like 0 or "")', 'Always the right-hand value', 'A boolean'], 1, '?? differs from || by not treating 0, "", or false as reasons to fall back to the right side.'),
      mcq('What is memoization?', ['Renaming variables for clarity', 'Caching the results of expensive function calls to avoid redundant computation', 'A memory leak pattern', 'A type of closure error'], 1, 'Memoization trades memory for speed by storing previously computed results.'),
      mcq('What does Array.prototype.reduce() do?', ['Removes duplicate elements', 'Reduces an array to a single accumulated value using a callback function', 'Sorts an array in place', 'Filters out falsy values'], 1, 'reduce() iterates through an array, building up a single result via an accumulator.'),
    ],
  },
  React: {
    quizTitle: 'React Advanced',
    difficulty: 'ADVANCED',
    duration: 30,
    questions: [
      mcq('What problem does React.memo solve?', ['Memory leaks', 'Prevents unnecessary re-renders of a component when its props haven\'t changed', 'Slow initial page load', 'Missing PropTypes'], 1, 'React.memo memoizes a component, skipping re-render if props are shallowly equal to the previous render.'),
      mcq('What is the purpose of the useReducer hook?', ['To replace useState entirely', 'To manage more complex state logic using a reducer function, similar to Redux', 'To fetch data from an API', 'To handle CSS transitions'], 1, 'useReducer is useful when state logic involves multiple sub-values or complex transitions.'),
      mcq('What is a Higher-Order Component (HOC)?', ['A component rendered at the top of the tree', 'A function that takes a component and returns a new component with added behavior', 'A CSS-in-JS library', 'A type of context provider'], 1, 'HOCs are a pattern for reusing component logic by wrapping components with additional functionality.'),
      mcq('What does React.lazy() enable?', ['Server-side rendering', 'Code-splitting by loading a component only when it is needed', 'Automatic testing', 'CSS lazy loading'], 1, 'React.lazy() combined with Suspense defers loading a component\'s code until it is actually rendered.'),
      mcq('What is the purpose of Suspense in React?', ['Pausing all rendering permanently', 'Letting components "wait" for something (like lazy-loaded code or data) before rendering, showing a fallback meanwhile', 'Catching JavaScript errors', 'Managing global state'], 1, 'Suspense shows a fallback UI while the wrapped component(s) are not yet ready to render.'),
      mcq('What is the key difference between state and props?', ['They are the same thing', 'State is local and mutable within a component; props are passed in from a parent and are read-only', 'Props can be changed by the child, state cannot', 'State is always global'], 1, 'A component owns and can update its own state, while props flow down and are immutable from the child\'s perspective.'),
      mcq('What does "reconciliation" refer to in React?', ['Merging Git branches', 'The algorithm React uses to diff the virtual DOM and efficiently update the real DOM', 'Combining multiple components into one', 'Resolving prop type errors'], 1, 'Reconciliation is how React figures out the minimal set of real DOM changes needed after a re-render.'),
      mcq('What is a custom hook?', ['A hook provided by a third-party library only', 'A reusable function, conventionally starting with "use", that encapsulates stateful logic', 'A class component method', 'A type of HOC'], 1, 'Custom hooks let you extract and reuse component logic built from other hooks.'),
      mcq('What problem do error boundaries solve?', ['Preventing all runtime errors', 'Catching JavaScript errors in child components and displaying a fallback UI instead of crashing the whole app', 'Validating prop types', 'Handling network errors in fetch calls'], 1, 'Error boundaries are components that catch rendering errors in their child tree.'),
      mcq('What does the dependency array in useEffect control?', ['How many times the component renders', 'When the effect re-runs, based on which values it depends on', 'The order effects run in', 'Whether the effect is synchronous'], 1, 'The effect re-runs only when one of the values in the dependency array changes between renders.'),
      mcq('What is context used for in React?', ['Improving SEO', 'Sharing data across the component tree without manually passing props at every level', 'Styling components', 'Handling form submission'], 1, 'Context avoids "prop drilling" by making values available to any descendant that subscribes to it.'),
      mcq('What does "batching" mean in the context of React state updates?', ['Sending API requests in batches', 'Grouping multiple state updates into a single re-render for better performance', 'Deleting old state', 'Running effects in parallel'], 1, 'Batching avoids multiple unnecessary re-renders when several state updates happen close together.'),
      mcq('What does React StrictMode help catch during development?', ['CSS errors', 'Potential problems like unsafe lifecycles, side effects, and deprecated APIs', 'Network latency', 'TypeScript type errors'], 1, 'StrictMode intentionally double-invokes some functions in development to surface impure logic.'),
      mcq('What is the main difference between controlled and uncontrolled components?', ['They render differently visually', 'Controlled components have their value managed by React state; uncontrolled components manage their own state via the DOM, accessed with refs', 'Uncontrolled components cannot have event handlers', 'Controlled components are always faster'], 1, 'Controlled inputs sync value with state on every change; uncontrolled inputs let the DOM hold the current value.'),
    ],
  },
  'Node.js': {
    quizTitle: 'Node.js Advanced',
    difficulty: 'ADVANCED',
    duration: 30,
    questions: [
      mcq('What is the purpose of a Node.js Stream?', ['Storing data permanently', 'Processing data piece by piece rather than loading it all into memory at once', 'Compressing files', 'Rendering HTML'], 1, 'Streams let you handle large amounts of data efficiently, such as reading a big file in chunks.'),
      mcq('What does process.nextTick() do?', ['Schedules a task for the next day', 'Queues a callback to run immediately after the current operation, before the event loop continues', 'Restarts the Node process', 'Delays execution by one second'], 1, 'nextTick callbacks run before I/O events and even before Promise microtasks in Node\'s internal ordering.'),
      mcq('What is a Buffer used for in Node.js?', ['Storing environment variables', 'Handling raw binary data', 'Caching HTTP responses', 'Storing JSON objects'], 1, 'Buffers represent fixed-length sequences of bytes, used for things like file I/O and network data.'),
      mcq('What does the Node.js cluster module allow you to do?', ['Connect to a database cluster', 'Spawn multiple Node.js processes to take advantage of multi-core systems', 'Group related routes together', 'Cache responses in memory'], 1, 'Since Node is single-threaded per process, cluster forks multiple processes to use all CPU cores.'),
      mcq('What is the key difference between require() and import in Node.js?', ['They are exactly the same', 'require is CommonJS and synchronous; import is ES Modules syntax and can be used asynchronously', 'import only works in the browser', 'require is deprecated'], 1, 'CommonJS (require) and ES Modules (import) are two different module systems with different loading semantics.'),
      mcq('What is a JWT (JSON Web Token) typically used for?', ['Storing large files', 'Securely transmitting claims, like authentication info, between parties as a compact signed token', 'Compressing HTTP responses', 'Formatting error messages'], 1, 'JWTs are commonly used for stateless authentication, verified using a signature.'),
      mcq('What is the purpose of connection pooling in database access?', ['Encrypting connections', 'Reusing a set of database connections instead of opening/closing one per request, improving performance', 'Load balancing HTTP traffic', 'Caching query results'], 1, 'Pools avoid the overhead of establishing a new database connection for every single query.'),
      mcq('What does "graceful shutdown" mean for a Node.js server?', ['Force-killing the process immediately', 'Closing existing connections and cleaning up resources properly before the process exits', 'Restarting automatically on crash', 'Logging an error and continuing'], 1, 'Graceful shutdown avoids dropping in-flight requests or leaving resources in a bad state.'),
      mcq('What is the purpose of middleware chaining in Express?', ['Speeding up routing', 'Passing a request through multiple processing steps (auth, validation, logging) before reaching the final handler', 'Combining multiple servers into one', 'Caching static files'], 1, 'Each middleware can inspect/modify the request or short-circuit it before passing control to the next.'),
      mcq('What does rate limiting protect an API against?', ['SQL injection', 'Abuse from too many requests in a short time, like brute-force attacks or scraping', 'Cross-site scripting', 'Broken links'], 1, 'Rate limiting caps how many requests a client can make in a given time window.'),
      mcq('What does "idempotent" mean for a REST API endpoint?', ['It never returns an error', 'Making the same request multiple times produces the same result as making it once', 'It always returns JSON', 'It requires authentication'], 1, 'GET, PUT, and DELETE are typically idempotent; POST typically is not, since repeating it often creates duplicates.'),
      mcq('What is the purpose of a webhook?', ['A type of database index', 'Allowing one system to notify another in real time via an HTTP callback when an event occurs', 'A caching layer', 'A load balancer'], 1, 'Instead of polling, webhooks let a service push event notifications to a registered URL.'),
      mcq('What does horizontal scaling mean for a Node.js application?', ['Making the server hardware faster', 'Running multiple instances of the app across servers/processes to handle more load', 'Increasing the code\'s line count', 'Reducing the number of dependencies'], 1, 'Horizontal scaling adds more machines/processes, as opposed to vertical scaling which adds more power to one machine.'),
      mcq('Why is async/await generally preferred over raw Promises with .then() chains?', ['It runs faster', 'It improves readability of asynchronous code by making it look more like synchronous code', 'It removes the need for error handling', 'It works only in Node.js, not browsers'], 1, 'async/await is syntactic sugar over Promises that avoids deeply nested .then() chains.'),
    ],
  },
  Python: {
    quizTitle: 'Python Advanced',
    difficulty: 'ADVANCED',
    duration: 25,
    questions: [
      mcq('What is a decorator in Python?', ['A design pattern for classes only', 'A function that wraps another function to extend its behavior without modifying it directly', 'A type of comment', 'A built-in data type'], 1, 'Decorators (using @) let you add functionality to functions or methods in a reusable, readable way.'),
      mcq('What does the yield keyword do?', ['Ends a function immediately', 'Turns a function into a generator, pausing and returning a value each time it is called', 'Raises an exception', 'Imports a module'], 1, 'yield produces a sequence of values lazily, one at a time, pausing the function\'s state between calls.'),
      mcq('What is the Global Interpreter Lock (GIL)?', ['A security feature for imports', 'A mutex that allows only one thread to execute Python bytecode at a time in CPython', 'A type of lock file', 'A memory management setting'], 1, 'The GIL limits true parallel execution of Python threads within a single process (in the standard CPython implementation).'),
      mcq('What is the purpose of a context manager (the "with" statement)?', ['To define a class', 'To automatically manage setup and teardown of resources, like closing files, even if an error occurs', 'To handle exceptions permanently', 'To speed up loops'], 1, 'Context managers ensure cleanup code runs reliably, commonly used for file handles and connections.'),
      mcq('What is the key difference between a list and a generator expression?', ['They produce different results', 'A list stores all values in memory at once; a generator produces values lazily, one at a time', 'Generators are always faster to create', 'Lists cannot be iterated'], 1, 'Generators are more memory-efficient for large or infinite sequences since they don\'t materialize the whole sequence.'),
      mcq('What do *args and **kwargs allow a function to accept?', ['Only two arguments', 'A variable number of positional arguments and keyword arguments respectively', 'Only default arguments', 'Type-annotated arguments'], 1, '*args collects extra positional arguments into a tuple; **kwargs collects extra keyword arguments into a dict.'),
      mcq('What is "duck typing" in Python?', ['A naming convention', 'An object\'s suitability is determined by its methods/behavior rather than its explicit type', 'A type of error handling', 'A performance optimization'], 1, '"If it walks like a duck and quacks like a duck..." - Python cares about behavior, not declared types.'),
      mcq('What does the @staticmethod decorator do?', ['Makes a method run faster', 'Defines a method that doesn\'t access instance (self) or class (cls) state', 'Makes a method private', 'Converts a method into a property'], 1, 'Static methods behave like regular functions namespaced within a class, with no implicit first argument.'),
      mcq('What is a metaclass in Python?', ['A class with no methods', 'A class whose instances are themselves classes, controlling how classes are created', 'A built-in exception type', 'A type of decorator'], 1, 'Metaclasses (like "type") let you customize class creation itself, not just instances.'),
      mcq('What does the "is" operator compare, as opposed to "=="?', ['String length', 'Object identity (whether two references point to the same object in memory)', 'Data type only', 'Nothing - they are identical'], 1, '"==" checks value equality, while "is" checks whether both variables reference the exact same object.'),
      mcq('What is the purpose of virtual environments in Python?', ['Running Python faster', 'Isolating a project\'s dependencies from the global Python installation and other projects', 'Encrypting source code', 'Compiling Python to machine code'], 1, 'Virtual environments prevent dependency version conflicts between different projects.'),
      mcq('What does "monkey patching" mean?', ['Fixing bugs during code review', 'Dynamically modifying a class or module\'s behavior at runtime', 'A type of unit test', 'Renaming variables automatically'], 1, 'Monkey patching changes code behavior at runtime without altering the original source, often used cautiously.'),
      mcq('What is the key difference between a shallow copy and a deep copy?', ['They produce identical results always', 'A shallow copy copies references to nested objects; a deep copy recursively copies nested objects too', 'Deep copy is always faster', 'Shallow copy only works on strings'], 1, 'Modifying a nested object in a shallow copy also affects the original, unlike with a deep copy.'),
    ],
  },
  Database: {
    quizTitle: 'Database Advanced',
    difficulty: 'ADVANCED',
    duration: 30,
    questions: [
      mcq('What is a database view?', ['A physical copy of a table', 'A virtual table based on the result of a stored query', 'A type of index', 'A backup mechanism'], 1, 'Views present query results as if they were a table, without duplicating the underlying data.'),
      mcq('What is the purpose of database sharding?', ['Encrypting sensitive columns', 'Splitting a large database across multiple servers to distribute load and storage', 'Removing duplicate rows', 'Creating backups'], 1, 'Sharding horizontally partitions data across multiple database instances to scale beyond a single server.'),
      mcq('What does denormalization trade off?', ['Nothing - it has no downsides', 'Trades increased data redundancy for improved read performance, the opposite of normalization', 'Reduces storage space', 'Improves write performance only'], 1, 'Denormalization intentionally duplicates data to avoid expensive joins, at the cost of redundancy.'),
      mcq('What is a deadlock in a database?', ['A crashed server', 'When two or more transactions are each waiting on locks held by the other, unable to proceed', 'A failed backup', 'A slow query'], 1, 'Deadlocks occur when transactions form a circular wait on each other\'s locked resources.'),
      mcq('What is the key difference between OLTP and OLAP systems?', ['They are the same', 'OLTP handles many small transactional operations; OLAP handles complex analytical queries over large datasets', 'OLAP is only for NoSQL databases', 'OLTP is always faster for reporting'], 1, 'OLTP (Online Transaction Processing) favors fast small writes; OLAP (Online Analytical Processing) favors complex aggregate reads.'),
      mcq('What is a "read replica" in database architecture?', ['A backup that can\'t be queried', 'A copy of the database used to serve read queries, reducing load on the primary database', 'A cached query result', 'A type of index'], 1, 'Read replicas offload read traffic from the primary, which typically still handles all writes.'),
      mcq('What is a stored procedure?', ['A saved query result', 'A precompiled set of SQL statements stored in the database and executed as a single unit', 'A type of trigger', 'A database backup format'], 1, 'Stored procedures encapsulate reusable logic directly within the database.'),
      mcq('What is the purpose of database migrations?', ['Backing up data', 'Versioning and applying incremental changes to a database schema over time, in a repeatable way', 'Encrypting the database', 'Load balancing queries'], 1, 'Migrations let schema changes be tracked, applied, and rolled back consistently across environments.'),
      mcq('What does "isolation level" control in a database transaction?', ['How fast the transaction runs', 'How much one transaction\'s changes are visible to concurrent transactions before committing', 'The size of the transaction log', 'Which tables can be modified'], 1, 'Isolation levels (e.g. Read Committed, Serializable) balance consistency against concurrency performance.'),
      mcq('What is a covering index?', ['An index on every column in a table', 'An index that contains all the columns needed to satisfy a query without accessing the actual table rows', 'A backup index', 'An index that never needs updating'], 1, 'Covering indexes let the database answer a query directly from the index, avoiding extra lookups.'),
      mcq('What does "eventual consistency" mean in distributed databases?', ['Data is never consistent', 'Replicas will converge to the same data eventually, but may be temporarily inconsistent', 'All writes fail until consistency is reached', 'It only applies to SQL databases'], 1, 'Eventually consistent systems trade strict immediate consistency for higher availability and lower latency.'),
      mcq('What is the "N+1 query problem"?', ['A syntax error in SQL', 'Executing one query to fetch a list, then N additional queries for each item\'s related data, causing performance issues', 'A type of deadlock', 'Running out of database connections'], 1, 'The N+1 problem is a common ORM pitfall solved by eager loading / joins instead of per-item queries.'),
      mcq('What is a materialized view?', ['A view that only shows table names', 'A view whose results are physically stored and periodically refreshed, unlike a regular (virtual) view', 'A temporary table', 'A type of trigger'], 1, 'Materialized views trade some data freshness for much faster read performance on complex queries.'),
    ],
  },
};


async function findOrCreateQuiz(client, categoryName, config, adminId) {
  const categoryResult = await client.query('SELECT id FROM categories WHERE name = $1', [categoryName]);
  if (categoryResult.rows.length === 0) {
    throw new Error(`Category "${categoryName}" not found - run the base seed.js first.`);
  }
  const categoryId = categoryResult.rows[0].id;

  const existing = await client.query('SELECT * FROM quizzes WHERE title = $1', [config.quizTitle]);
  if (existing.rows.length > 0) {
    return existing.rows[0];
  }

  const result = await client.query(
    `INSERT INTO quizzes
      (title, description, category_id, difficulty, duration_minutes, passing_score, max_attempts, status, created_by, questions_per_attempt)
     VALUES ($1,$2,$3,$4,$5,60,2,'PUBLISHED',$6,$7)
     RETURNING *`,
    [
      config.quizTitle,
      `Test your knowledge of ${categoryName}.`,
      categoryId,
      config.difficulty,
      config.duration,
      adminId,
      config.questions.length,
    ]
  );
  return result.rows[0];
}

// Keeps questions_per_attempt in sync with the ACTUAL number of questions stored
// for this quiz (not just this script's array length) - important for JavaScript
// Fundamentals, whose bank also includes 3 questions from the original seed.js.
async function syncQuestionsPerAttempt(client, quizId) {
  const totalResult = await client.query('SELECT COUNT(*) FROM questions WHERE quiz_id = $1', [quizId]);
  const total = Number(totalResult.rows[0].count);
  await client.query('UPDATE quizzes SET questions_per_attempt = $1 WHERE id = $2', [total, quizId]);
  return total;
}

async function topUpQuestions(client, quiz, questions) {
  let added = 0;
  let updated = 0;
  for (let i = 0; i < questions.length; i++) {
    const q = questions[i];
    const negativeMarks = q.negativeMarks ?? 0.25; // quarter-mark penalty per wrong answer by default
    const questionType = q.type || 'SINGLE';

    const existing = await client.query(
      'SELECT id, negative_marks, question_type FROM questions WHERE quiz_id = $1 AND question_text = $2',
      [quiz.id, q.text]
    );
    if (existing.rows.length > 0) {
      // Already seeded - just make sure negative marking / type is applied even to
      // questions inserted before these features existed.
      const row = existing.rows[0];
      if (Number(row.negative_marks) !== negativeMarks || row.question_type !== questionType) {
        await client.query('UPDATE questions SET negative_marks = $1, question_type = $2 WHERE id = $3', [
          negativeMarks,
          questionType,
          row.id,
        ]);
        updated += 1;
      }
      continue;
    }

    const questionResult = await client.query(
      `INSERT INTO questions (quiz_id, question_text, marks, negative_marks, explanation, order_index, question_type)
       VALUES ($1,$2,1,$3,$4,$5,$6) RETURNING id`,
      [quiz.id, q.text, negativeMarks, q.explanation, i, questionType]
    );
    const questionId = questionResult.rows[0].id;

    const correctIndices = questionType === 'MULTIPLE' ? q.correctIndices : [q.correctIndex];

    for (let j = 0; j < q.options.length; j++) {
      await client.query(
        `INSERT INTO options (question_id, option_text, is_correct, order_index) VALUES ($1,$2,$3,$4)`,
        [questionId, q.options[j], correctIndices.includes(j), j]
      );
    }
    added += 1;
  }
  return { added, updated };
}

async function run() {
  const client = await pool.connect();
  try {
    const adminResult = await client.query(`SELECT id FROM users WHERE role = 'ADMIN' ORDER BY created_at ASC LIMIT 1`);
    if (adminResult.rows.length === 0) {
      throw new Error('No admin account found - run "npm run seed" first to create one.');
    }
    const adminId = adminResult.rows[0].id;

    for (const [categoryName, config] of Object.entries(TOPICS)) {
      const quiz = await findOrCreateQuiz(client, categoryName, config, adminId);
      const { added, updated } = await topUpQuestions(client, quiz, config.questions);
      // Make sure this quiz shows its ENTIRE question bank every attempt (just reshuffled),
      // rather than a smaller random subset.
      const total = await syncQuestionsPerAttempt(client, quiz.id);
      console.log(
        `${config.quizTitle}: +${added} new, ${updated} updated (negative marking), ${total} total in bank - all ${total} shown per attempt.`
      );
    }

    for (const [categoryName, config] of Object.entries(ADVANCED_TOPICS)) {
      const quiz = await findOrCreateQuiz(client, categoryName, config, adminId);
      const { added, updated } = await topUpQuestions(client, quiz, config.questions);
      const total = await syncQuestionsPerAttempt(client, quiz.id);
      console.log(
        `${config.quizTitle}: +${added} new, ${updated} updated (negative marking), ${total} total in bank - all ${total} shown per attempt.`
      );
    }

    console.log('Topic quiz seeding complete.');
  } catch (err) {
    console.error('Seeding failed:', err.message);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

run();