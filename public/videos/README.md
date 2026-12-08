# Videos folder

The walkthrough's videos are no longer files in this folder. Each build step shows the YouTube video of the Course lesson it names (`lesson` in `public/js/guide/content.js`), and the one list of videos is `public/data/course.json`: paste a video's id into a lesson's `youtube` field and it appears on the Course page and on its build step. A lesson with no id shows "Video coming soon".

Video files are never committed: `.gitignore` keeps every video and audio extension out.
