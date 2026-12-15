use boxlinkbox::{
    domain::{Group, Library, Link, normalize_url},
    repository::Repository,
};

#[test]
fn url_validation() {
    assert_eq!(
        normalize_url(" example.com ").unwrap(),
        "https://example.com/"
    );
    for bad in [
        "",
        "javascript:alert(1)",
        "file:///C:/Windows",
        "https://user:secret@example.com",
        "https://",
        "data:text/html,x",
    ] {
        assert!(normalize_url(bad).is_err(), "{bad}");
    }
    assert!(normalize_url(&"x".repeat(8193)).is_err());
}
#[test]
fn duplicate_and_boundary_validation() {
    let mut data = Library::default();
    data.groups.push(Group {
        id: 1,
        name: "Test".into(),
        links: vec![],
    });
    data.groups[0].links.push(Link {
        id: 3,
        title: "Example".into(),
        url: "https://example.com".into(),
        note: "".into(),
    });
    assert!(data.validate().is_ok());
    let mut duplicate = data.groups[0].links[0].clone();
    duplicate.id = 4;
    data.groups[0].links.push(duplicate);
    assert!(data.validate().is_err());
    data.groups[0].links.pop();
    data.groups[0].name = "".into();
    assert!(data.validate().is_err());
}
#[test]
fn persistence_recovery_and_atomic_rejection() {
    let folder = tempfile::tempdir().unwrap();
    let path = folder.path().join("test.db");
    let mut repo = Repository::open(&path).unwrap();
    let first = Library::default();
    repo.save(&first).unwrap();
    let mut second = first.clone();
    second.groups.push(Group {
        id: 1,
        name: "研究".into(),
        links: vec![],
    });
    repo.save(&second).unwrap();
    assert_eq!(repo.recover().unwrap(), first);
    let mut bad = second.clone();
    bad.version = 2;
    assert!(repo.save(&bad).is_err());
    drop(repo);
    assert_eq!(Repository::open(&path).unwrap().load().unwrap(), second);
}

#[test]
fn invalid_primary_record_can_recover_last_good_data() {
    let folder = tempfile::tempdir().unwrap();
    let path = folder.path().join("recovery.db");
    let mut repo = Repository::open(&path).unwrap();
    let first = Library::default();
    repo.save(&first).unwrap();
    let mut second = first.clone();
    second.theme = "dark".into();
    repo.save(&second).unwrap();
    drop(repo);
    let connection = rusqlite::Connection::open(&path).unwrap();
    connection
        .execute("UPDATE library SET data='broken'", [])
        .unwrap();
    drop(connection);
    let repo = Repository::open(&path).unwrap();
    assert!(repo.load().is_err());
    assert_eq!(repo.recover().unwrap(), first);
}

#[test]
fn backup_roundtrip_and_unknown_version() {
    let data = Library::default();
    let json = serde_json::to_vec_pretty(&data).unwrap();
    let imported: Library = serde_json::from_slice(&json).unwrap();
    assert_eq!(imported, data);
    assert!(imported.validate().is_ok());
    assert!(serde_json::from_slice::<Library>(b"not json").is_err());
    let mut unknown = data;
    unknown.version = 99;
    assert!(unknown.validate().is_err());
}

#[test]
fn explicit_ports_and_urls_inside_queries_are_normalized() {
    assert_eq!(
        normalize_url("localhost:8080").unwrap(),
        "https://localhost:8080/"
    );
    assert_eq!(
        normalize_url("example.org:8443/a").unwrap(),
        "https://example.org:8443/a"
    );
    assert_eq!(
        normalize_url("example.org/?q=https://example.com").unwrap(),
        "https://example.org/?q=https://example.com"
    );
    assert!(normalize_url("javascript:123").is_err());
}

#[test]
fn recovery_survives_primary_repair_and_missing_row() {
    let folder = tempfile::tempdir().unwrap();
    let path = folder.path().join("restore.db");
    let mut repo = Repository::open(&path).unwrap();
    let good = Library {
        theme: "light".into(),
        ..Default::default()
    };
    repo.save(&good).unwrap();
    repo.save(&Library::default()).unwrap();
    let db = rusqlite::Connection::open(&path).unwrap();
    for sql in ["UPDATE library SET data='broken'", "DELETE FROM library"] {
        db.execute(sql, []).unwrap();
        assert!(repo.load().is_err());
        assert_eq!(repo.load_or_repair().unwrap(), (good.clone(), true));
        assert_eq!(repo.load().unwrap(), good);
        assert_eq!(repo.recover().unwrap(), good);
    }
}

#[test]
fn import_supports_utf8_bom_and_rejects_lossy_ids() {
    let folder = tempfile::tempdir().unwrap();
    let path = folder.path().join("library.json");
    let mut data = Library {
        groups: vec![Group {
            id: (1 << 53) - 1,
            name: "a".into(),
            links: vec![],
        }],
        ..Default::default()
    };
    std::fs::write(
        &path,
        [
            b"\xef\xbb\xbf".as_slice(),
            &serde_json::to_vec(&data).unwrap(),
        ]
        .concat(),
    )
    .unwrap();
    assert_eq!(boxlinkbox::backup::import(&path).unwrap().next_id(), 1);
    data.groups[0].id += 1;
    std::fs::write(&path, serde_json::to_vec(&data).unwrap()).unwrap();
    assert!(boxlinkbox::backup::import(&path).is_err());
}

#[test]
fn newer_storage_is_not_silently_overwritten() {
    let folder = tempfile::tempdir().unwrap();
    let path = folder.path().join("future.db");
    let mut repo = Repository::open(&path).unwrap();
    repo.save(&Library::default()).unwrap();
    repo.save(&Library::default()).unwrap();
    let db = rusqlite::Connection::open(&path).unwrap();
    let future = serde_json::to_string(&Library {
        version: 2,
        ..Default::default()
    })
    .unwrap();
    db.execute("UPDATE library SET data=?1", [&future]).unwrap();
    assert!(repo.load_or_repair().is_err());
    let stored: String = db
        .query_row("SELECT data FROM library", [], |r| r.get(0))
        .unwrap();
    assert_eq!(future, stored);
}
