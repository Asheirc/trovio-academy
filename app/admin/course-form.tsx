import { createCourse } from "./actions";

export default function CourseForm() {
  return (
    <form action={createCourse} className="admin-form">
      <div className="admin-form-grid">
        <label className="admin-field admin-field-wide">
          <span>Course title *</span>
          <input name="title" required placeholder="e.g. Amazon Seller Masterclass" />
        </label>
        <label className="admin-field">
          <span>URL slug</span>
          <input name="slug" placeholder="Leave blank to use the title" />
        </label>
        <label className="admin-field">
          <span>Category</span>
          <input name="category" defaultValue="E-Commerce" required />
        </label>
        <label className="admin-field admin-field-wide">
          <span>Short description *</span>
          <input name="short_description" required maxLength={220} placeholder="A short summary shown on course cards" />
        </label>
        <label className="admin-field admin-field-wide">
          <span>Full description *</span>
          <textarea name="description" rows={6} required placeholder="Explain what students will learn in this programme." />
        </label>
        <label className="admin-field">
          <span>Difficulty level</span>
          <select name="level" defaultValue="beginner">
            <option value="beginner">Beginner</option>
            <option value="intermediate">Intermediate</option>
            <option value="advanced">Advanced</option>
            <option value="all_levels">All levels</option>
          </select>
        </label>
        <label className="admin-field">
          <span>Course language</span>
          <select name="language" defaultValue="en">
            <option value="en">English</option>
            <option value="ml">Malayalam</option>
            <option value="ar">Arabic</option>
          </select>
        </label>
        <label className="admin-field">
          <span>Price (INR ₹)</span>
          <input name="price_inr" type="number" min="0" step="1" defaultValue="0" required />
        </label>
        <label className="admin-field">
          <span>Price (AED د.إ)</span>
          <input name="price_aed" type="number" min="0" step="1" defaultValue="0" required />
        </label>
        <label className="admin-field">
          <span>Publish status</span>
          <select name="status" defaultValue="draft">
            <option value="draft">Save as draft</option>
            <option value="published">Publish course now</option>
          </select>
        </label>
      </div>
      <div className="admin-form-footer">
        <p>Draft courses stay private. Published courses can appear in the public catalogue.</p>
        <button className="button button-green" type="submit">Save course <span>↗</span></button>
      </div>
    </form>
  );
}
