<?php
/**
 * The forms of the test site: two forms and the pages that show them.
 *
 * Run inside the site with WP-CLI, once the plugin is active:
 *
 *   wp eval-file form-site.php              the forms and their pages (what is there already is put back as the
 *                                           build makes it)
 *   wp eval-file form-site.php content      the same
 *   wp eval-file form-site.php reset        put the forms back as the build left them, after a run that was stopped
 *                                           half way: the forms named "Webship test …" go, the build's forms get
 *                                           their fields, mail and messages back
 *   wp eval-file form-site.php status       say what the forms hold
 *   wp eval-file form-site.php counts       the counts a test run must leave as it found them (CI compares them)
 *
 * The forms are saved with the plugin's own functions (WPCF7_ContactForm::get_template, wpcf7_save_contact_form), so
 * their fields, mail and messages are the ones the plugin keeps. No account is created here: the build creates them.
 */

$webship_mode = isset( $args[0] ) ? $args[0] : 'all';

/** The host of the site, for the sender of the mail (the plugin asks for an address of the site's own domain). */
function webship_host() {
	$host = wp_parse_url( home_url(), PHP_URL_HOST );
	return $host ? $host : 'example.com';
}

/**
 * The event registration form: one field of each kind a form offers, its two mails and its messages. Its mails name
 * the event and the administrator account of the suite, not the site's own title and address, so that they read the
 * same on any site built with these forms.
 */
function webship_registration_form() {
	$form = <<<'FORM'
<label> Your name
    [text* your-name autocomplete:name] </label>

<label> Your email
    [email* your-email autocomplete:email] </label>

<label> Phone
    [tel your-phone] </label>

<label> Website
    [url your-website] </label>

<label> Number of seats
    [number* your-seats min:1 max:5 "1"] </label>

<label> Preferred date
    [date your-date] </label>

<label> Session
    [select* your-session include_blank "Morning" "Afternoon" "Evening"] </label>

<fieldset>
<legend>How should we contact you?</legend>
[radio your-contact use_label_element default:1 "Email" "Phone"]
</fieldset>

<fieldset>
<legend>Topics</legend>
[checkbox your-topics use_label_element "Testing" "Building" "Hosting"]
</fieldset>

<label> Subject
    [text* your-subject] </label>

<label> Your message (optional)
    [textarea your-message maxlength:500] </label>

<label> Attachment (optional)
    [file your-file limit:1mb filetypes:txt|pdf] </label>

[quiz your-quiz "What is 2 + 3?|5"]

[acceptance your-consent] I agree that the organisers keep my details for this event. [/acceptance]

[submit "Register"]
FORM;

	$host = webship_host();
	return array(
		'title'               => 'Webship event registration',
		'locale'              => 'en_US',
		'form'                => $form,
		'mail'                => array(
			'active'             => true,
			'subject'            => 'Webship Events registration: "[your-subject]"',
			'sender'             => "Webship Events <wordpress@{$host}>",
			'recipient'          => 'administrator@example.com',
			'body'               => "From: [your-name] [your-email]\nPhone: [your-phone]\nWebsite: [your-website]\nSeats: [your-seats]\nDate: [your-date]\nSession: [your-session]\nContact by: [your-contact]\nTopics: [your-topics]\nSubject: [your-subject]\n\nMessage:\n[your-message]\n\n-- \nThis e-mail was sent from the event registration form of Webship Events ([_site_url])",
			'additional_headers' => 'Reply-To: [your-email]',
			'attachments'        => '[your-file]',
			'use_html'           => false,
			'exclude_blank'      => false,
		),
		'mail_2'              => array(
			'active'             => true,
			'subject'            => 'Your registration on Webship Events',
			'sender'             => "Webship Events <wordpress@{$host}>",
			'recipient'          => '[your-email]',
			'body'               => "Hello [your-name],\n\nThank you for registering for the [your-session] session ([your-seats] seats).\n\nSubject: [your-subject]\n\n-- \nThis e-mail was sent from the event registration form of Webship Events ([_site_url])",
			'additional_headers' => 'Reply-To: administrator@example.com',
			'attachments'        => '',
			'use_html'           => false,
			'exclude_blank'      => false,
		),
		'messages'            => array(),
		'additional_settings' => '',
	);
}

/** The forms of the build, by title: the plugin's own first form and the event registration form. */
function webship_forms() {
	$contact = WPCF7_ContactForm::get_template( array( 'title' => 'Contact form 1' ) );
	$host    = webship_host();
	// Its mail goes to the administrator account of the suite, whatever address the site's installer has.
	$mail    = $contact->prop( 'mail' );
	$mail['sender']    = "[_site_title] <wordpress@{$host}>";
	$mail['recipient'] = 'administrator@example.com';
	$mail_2  = $contact->prop( 'mail_2' );
	$mail_2['sender'] = "[_site_title] <wordpress@{$host}>";
	return array(
		'Contact form 1'              => array(
			'title'               => 'Contact form 1',
			'locale'              => 'en_US',
			'form'                => $contact->prop( 'form' ),
			'mail'                => $mail,
			'mail_2'              => $mail_2,
			'messages'            => $contact->prop( 'messages' ),
			'additional_settings' => '',
			'page'                => 'Contact',
		),
		'Webship event registration' => array_merge( webship_registration_form(), array( 'page' => 'Event registration' ) ),
	);
}

/** The forms of a title, oldest first. */
function webship_find_forms( $title ) {
	return get_posts(
		array(
			'post_type'   => 'wpcf7_contact_form',
			'post_status' => 'any',
			'title'       => $title,
			'numberposts' => -1,
			'orderby'     => 'ID',
			'order'       => 'ASC',
		)
	);
}

/** Save a form of the build with its fields, mail and messages, and the page that shows it. */
function webship_set_form( $definition ) {
	$found = webship_find_forms( $definition['title'] );
	$id    = $found ? (int) $found[0]->ID : -1;
	foreach ( array_slice( $found, 1 ) as $extra ) {
		wp_delete_post( $extra->ID, true );
	}
	$messages = $definition['messages'];
	if ( ! $messages ) {
		$messages = WPCF7_ContactForm::get_template()->prop( 'messages' );
	}
	$form = wpcf7_save_contact_form(
		array(
			'id'                  => $id,
			'title'               => $definition['title'],
			'locale'              => $definition['locale'],
			'form'                => $definition['form'],
			'mail'                => $definition['mail'],
			'mail_2'              => $definition['mail_2'],
			'messages'            => $messages,
			'additional_settings' => $definition['additional_settings'],
		)
	);
	if ( ! $form ) {
		fwrite( STDERR, "The form {$definition['title']} was not saved.\n" );
		exit( 1 );
	}
	// Read the form again: the plugin gives a new form its hash once it is saved.
	$form      = wpcf7_contact_form( $form->id() );
	$shortcode = $form->shortcode();
	$page      = get_page_by_path( sanitize_title( $definition['page'] ) );
	$content   = "<!-- wp:shortcode -->\n{$shortcode}\n<!-- /wp:shortcode -->";
	$args      = array(
		'post_type'    => 'page',
		'post_status'  => 'publish',
		'post_title'   => $definition['page'],
		'post_name'    => sanitize_title( $definition['page'] ),
		'post_content' => $content,
		'post_author'  => 1,
	);
	if ( $page ) {
		$args['ID'] = $page->ID;
		wp_update_post( $args );
	} else {
		wp_insert_post( $args );
	}
	return $form;
}

function webship_set_content() {
	foreach ( webship_forms() as $definition ) {
		$form = webship_set_form( $definition );
		echo "  {$definition['title']} (id {$form->id()}, {$form->hash()}) on the page \"{$definition['page']}\"\n";
	}
}

/** The forms a test run made ("Webship test …", case and space included) go. */
function webship_reset() {
	global $wpdb;
	$ids = $wpdb->get_col( $wpdb->prepare( "SELECT ID FROM {$wpdb->posts} WHERE post_type = 'wpcf7_contact_form' AND BINARY post_title LIKE %s", 'Webship test %' ) );
	foreach ( $ids as $id ) {
		wp_delete_post( (int) $id, true );
	}
	echo '  removed ' . count( $ids ) . " test forms\n";
	webship_set_content();
}

/** A form's fields, mail, mail (2), messages and additional settings, as one fingerprint. */
function webship_fingerprint( $form ) {
	$props = array();
	foreach ( array( 'form', 'mail', 'mail_2', 'messages', 'additional_settings' ) as $prop ) {
		$props[ $prop ] = $form->prop( $prop );
	}
	return substr( md5( wp_json_encode( $props ) ), 0, 12 );
}

function webship_status() {
	foreach ( WPCF7_ContactForm::find( array( 'orderby' => 'ID', 'order' => 'ASC' ) ) as $form ) {
		echo "{$form->title()} (id {$form->id()}, {$form->hash()}): {$form->shortcode()}\n";
	}
}

function webship_counts() {
	global $wpdb;
	$lines = array();
	$forms = WPCF7_ContactForm::find( array( 'orderby' => 'title', 'order' => 'ASC', 'post_status' => 'any' ) );
	$lines[] = 'forms: ' . count( $forms );
	foreach ( $forms as $form ) {
		$lines[] = "form {$form->title()}: " . get_post_status( $form->id() ) . ' ' . webship_fingerprint( $form );
	}
	$pages = $wpdb->get_results( "SELECT post_title, post_status, MD5(post_content) AS h FROM {$wpdb->posts} WHERE post_type = 'page' AND post_content LIKE '%[contact-form-7 %' ORDER BY post_title" );
	foreach ( $pages as $page ) {
		$lines[] = "page {$page->post_title}: {$page->post_status} " . substr( $page->h, 0, 12 );
	}
	$all_pages = $wpdb->get_results( "SELECT post_status, COUNT(*) AS n FROM {$wpdb->posts} WHERE post_type = 'page' GROUP BY post_status ORDER BY post_status" );
	$lines[]   = 'pages: ' . implode( ', ', array_map( function ( $r ) { return "{$r->post_status} {$r->n}"; }, $all_pages ) );
	foreach ( array( 'administrator', 'editor', 'author' ) as $login ) {
		$user    = get_user_by( 'login', $login );
		$lines[] = "account {$login}: " . ( $user ? implode( ',', $user->roles ) : 'none' );
	}
	echo implode( "\n", $lines ) . "\n";
}

switch ( $webship_mode ) {
	case 'all':
	case 'content':
		webship_set_content();
		break;
	case 'reset':
		webship_reset();
		break;
	case 'status':
		webship_status();
		break;
	case 'counts':
		webship_counts();
		break;
	default:
		fwrite( STDERR, "Unknown mode {$webship_mode}: content, reset, status or counts.\n" );
		exit( 1 );
}
